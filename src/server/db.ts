import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { Database } from "bun:sqlite";
import { asc, count, desc, gte, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import type {
  EvccTotal,
  HistoryRange,
  PatternCell,
  PatternHour,
  PatternInsights,
  PatternsResponse,
  PowerAggregation,
  Sample,
} from "../shared/types";
import { wToKw } from "../shared/units";
import { sampleProvenance, samples, type SampleRow } from "./schema";

const DB_PATH = join(import.meta.dir, "../../data/evcc-radar.db");
const MIGRATIONS_FOLDER = join(import.meta.dir, "../../drizzle");

mkdirSync(dirname(DB_PATH), { recursive: true });

const sqlite = new Database(DB_PATH);
sqlite.run("PRAGMA journal_mode = WAL;");
sqlite.run("PRAGMA foreign_keys = ON;");

const db = drizzle({ client: sqlite, schema: { samples, sampleProvenance } });

migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

const RANGE_SECONDS: Record<Exclude<HistoryRange, "all">, number> = {
  "1h": 60 * 60,
  "24h": 24 * 60 * 60,
  "7d": 7 * 24 * 60 * 60,
  "30d": 30 * 24 * 60 * 60,
  "1y": 365 * 24 * 60 * 60,
};

const MAX_POINTS = 1440;

const rowToSample = (row: SampleRow): Sample => ({
  timestamp: row.timestamp,
  totalClients: row.totalClients,
  activeClients: row.activeClients,
  totalInstances: row.totalInstances,
  activeInstances: row.activeInstances,
  chargePower: row.chargePower,
  greenPower: row.greenPower,
  maxChargePower: row.maxChargePower,
  maxGreenPower: row.maxGreenPower,
  chargeEnergy: row.chargeEnergy,
  greenEnergy: row.greenEnergy,
});

export const insertSample = (timestamp: number, data: EvccTotal): boolean => {
  const inserted = db
    .insert(samples)
    .values({
      timestamp,
      totalClients: data.totalClients,
      activeClients: data.activeClients,
      totalInstances: data.totalInstances,
      activeInstances: data.activeInstances,
      chargePower: wToKw(data.chargePower),
      greenPower: wToKw(data.greenPower),
      maxChargePower: wToKw(data.maxChargePower),
      maxGreenPower: wToKw(data.maxGreenPower),
      chargeEnergy: data.chargeEnergy,
      greenEnergy: data.greenEnergy,
    })
    .onConflictDoNothing()
    .returning({ timestamp: samples.timestamp })
    .get();
  return inserted != null;
};

export const getLatest = (): Sample | null => {
  const row = db.select().from(samples).orderBy(desc(samples.timestamp)).limit(1).get();
  return row ? rowToSample(row) : null;
};

export const getTotalSamples = (): number => {
  const row = db.select({ n: count() }).from(samples).get();
  return row?.n ?? 0;
};

const rangeFilter = (range: HistoryRange) =>
  range === "all" ? undefined : gte(samples.timestamp, Math.floor(Date.now() / 1000) - RANGE_SECONDS[range]);

const aggregatePower = (
  column: typeof samples.chargePower | typeof samples.greenPower,
  aggregation: PowerAggregation,
) => {
  switch (aggregation) {
    case "min":
      return sql<number>`min(${column})`;
    case "average":
      return sql<number>`avg(${column})`;
    case "max":
    case "median":
      return sql<number>`max(${column})`;
  }
};

export const getHistory = (range: HistoryRange, powerAggregation: PowerAggregation = "max"): Sample[] => {
  const where = rangeFilter(range);
  const onePerDay = range === "1y" || range === "all";
  let firstTimestamp = 0;

  if (!onePerDay) {
    const firstTimestamps = db
      .select({ timestamp: samples.timestamp })
      .from(samples)
      .where(where)
      .orderBy(asc(samples.timestamp))
      .limit(MAX_POINTS + 1)
      .all();

    if (firstTimestamps.length <= MAX_POINTS) {
      const rows = db.select().from(samples).where(where).orderBy(asc(samples.timestamp)).all();
      return rows.map(rowToSample);
    }

    firstTimestamp = firstTimestamps[0]!.timestamp;
  }

  let bucketSeconds = 86_400;
  if (!onePerDay) {
    const last = db
      .select({ timestamp: samples.timestamp })
      .from(samples)
      .where(where)
      .orderBy(desc(samples.timestamp))
      .limit(1)
      .get();
    if (!last) return [];
    const span = last.timestamp - firstTimestamp;
    bucketSeconds = Math.max(1, Math.ceil(span / MAX_POINTS));
  }
  const bucket = onePerDay
    ? sql<number>`cast(${samples.timestamp} / ${bucketSeconds} as integer)`
    : sql<number>`cast((${samples.timestamp} - ${firstTimestamp}) / ${bucketSeconds} as integer)`;
  const dailyPowerAggregation = powerAggregation === "median" ? "max" : powerAggregation;

  const rows = db
    .select({
      timestamp:
        sql<number>`cast(round(case when ${onePerDay} then max(${samples.timestamp}) else avg(${samples.timestamp}) end) as integer)`.mapWith(
          Number,
        ),
      totalClients:
        sql<number>`cast(round(case when ${onePerDay} then max(${samples.totalClients}) else avg(${samples.totalClients}) end) as integer)`.mapWith(
          Number,
        ),
      activeClients:
        sql<number>`cast(round(case when ${onePerDay} then max(${samples.activeClients}) else avg(${samples.activeClients}) end) as integer)`.mapWith(
          Number,
        ),
      totalInstances:
        sql<number>`cast(round(case when ${onePerDay} then max(${samples.totalInstances}) else avg(${samples.totalInstances}) end) as integer)`.mapWith(
          Number,
        ),
      activeInstances:
        sql<number>`cast(round(case when ${onePerDay} then max(${samples.activeInstances}) else avg(${samples.activeInstances}) end) as integer)`.mapWith(
          Number,
        ),
      chargePower: (onePerDay
        ? aggregatePower(samples.chargePower, dailyPowerAggregation)
        : sql<number>`avg(${samples.chargePower})`
      ).mapWith(Number),
      greenPower: (onePerDay
        ? aggregatePower(samples.greenPower, dailyPowerAggregation)
        : sql<number>`avg(${samples.greenPower})`
      ).mapWith(Number),
      maxChargePower:
        sql<number>`case when ${onePerDay} then max(${samples.maxChargePower}) else avg(${samples.maxChargePower}) end`.mapWith(
          Number,
        ),
      maxGreenPower:
        sql<number>`case when ${onePerDay} then max(${samples.maxGreenPower}) else avg(${samples.maxGreenPower}) end`.mapWith(
          Number,
        ),
      chargeEnergy:
        sql<number>`case when ${onePerDay} then max(${samples.chargeEnergy}) else avg(${samples.chargeEnergy}) end`.mapWith(
          Number,
        ),
      greenEnergy:
        sql<number>`case when ${onePerDay} then max(${samples.greenEnergy}) else avg(${samples.greenEnergy}) end`.mapWith(
          Number,
        ),
    })
    .from(samples)
    .where(where)
    .groupBy(bucket)
    .orderBy(asc(bucket))
    .all();

  if (!onePerDay || powerAggregation !== "median") return rows;

  const rankedPower = db
    .select({
      bucket: bucket.as("bucket"),
      chargePower: samples.chargePower,
      greenPower: samples.greenPower,
      chargeRank: sql<number>`row_number() over (partition by ${bucket} order by ${samples.chargePower})`
        .mapWith(Number)
        .as("charge_rank"),
      chargeCount: sql<number>`count(*) over (partition by ${bucket})`.mapWith(Number).as("charge_count"),
      greenRank: sql<number>`row_number() over (partition by ${bucket} order by ${samples.greenPower})`
        .mapWith(Number)
        .as("green_rank"),
      greenCount: sql<number>`count(*) over (partition by ${bucket})`.mapWith(Number).as("green_count"),
    })
    .from(samples)
    .where(where)
    .as("ranked_power");
  const chargeMedianRank = sql`${rankedPower.chargeRank} in ((${rankedPower.chargeCount} + 1) / 2, (${rankedPower.chargeCount} + 2) / 2)`;
  const greenMedianRank = sql`${rankedPower.greenRank} in ((${rankedPower.greenCount} + 1) / 2, (${rankedPower.greenCount} + 2) / 2)`;
  const medians = db
    .select({
      bucket: rankedPower.bucket,
      chargePower: sql<number>`avg(case when ${chargeMedianRank} then ${rankedPower.chargePower} end)`.mapWith(Number),
      greenPower: sql<number>`avg(case when ${greenMedianRank} then ${rankedPower.greenPower} end)`.mapWith(Number),
    })
    .from(rankedPower)
    .where(sql`${chargeMedianRank} or ${greenMedianRank}`)
    .groupBy(sql`${rankedPower.bucket}`)
    .all();
  const medianByBucket = new Map<number, { chargePower: number; greenPower: number }>();
  for (const median of medians) {
    medianByBucket.set(Number(median.bucket), {
      chargePower: Number(median.chargePower),
      greenPower: Number(median.greenPower),
    });
  }

  return rows.map((row) => {
    const median = medianByBucket.get(Math.floor(row.timestamp / bucketSeconds));
    if (!median) throw new Error(`Missing daily power median for timestamp=${row.timestamp}`);
    return { ...row, chargePower: median.chargePower, greenPower: median.greenPower };
  });
};

const PATTERN_TIMEZONE = "Europe/Berlin" as const;
const berlinFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: PATTERN_TIMEZONE,
  weekday: "short",
  hour: "numeric",
  hourCycle: "h23",
});
const weekdayMap: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

type PatternAccumulator = {
  sampleCount: number;
  chargeSum: number;
  greenSum: number;
};

const berlinParts = (timestamp: number): { weekday: number; hour: number } => {
  const parts = berlinFormatter.formatToParts(new Date(timestamp * 1000));

  const weekdayLabel = parts.find((p) => p.type === "weekday")?.value;
  const hourRaw = parts.find((p) => p.type === "hour")?.value;
  const weekday = weekdayLabel != null ? weekdayMap[weekdayLabel] : undefined;
  const hour = hourRaw != null ? Number(hourRaw) : NaN;
  if (weekday == null || !Number.isFinite(hour)) {
    throw new Error(`Failed to resolve Berlin time parts for timestamp=${timestamp}`);
  }
  return { weekday, hour };
};

const finishAverage = (acc: PatternAccumulator): { avgChargePower: number | null; avgGreenPower: number | null } => {
  if (acc.sampleCount === 0) return { avgChargePower: null, avgGreenPower: null };
  return {
    avgChargePower: acc.chargeSum / acc.sampleCount,
    avgGreenPower: acc.greenSum / acc.sampleCount,
  };
};

export const getPatterns = (range: HistoryRange): PatternsResponse => {
  const where = rangeFilter(range);
  const rows = db
    .select({
      timestamp: samples.timestamp,
      chargePower: samples.chargePower,
      greenPower: samples.greenPower,
    })
    .from(samples)
    .where(where)
    .all();

  const cellAcc = new Map<string, PatternAccumulator>();
  const hourAcc = Array.from({ length: 24 }, (): PatternAccumulator => ({
    sampleCount: 0,
    chargeSum: 0,
    greenSum: 0,
  }));
  let greenShareSum = 0;
  let greenShareCount = 0;

  for (const row of rows) {
    const { weekday, hour } = berlinParts(row.timestamp);
    const key = `${weekday}:${hour}`;
    let cell = cellAcc.get(key);
    if (!cell) {
      cell = { sampleCount: 0, chargeSum: 0, greenSum: 0 };
      cellAcc.set(key, cell);
    }
    cell.sampleCount += 1;
    cell.chargeSum += row.chargePower;
    cell.greenSum += row.greenPower;

    const hourBucket = hourAcc[hour]!;
    hourBucket.sampleCount += 1;
    hourBucket.chargeSum += row.chargePower;
    hourBucket.greenSum += row.greenPower;

    if (row.chargePower > 0) {
      greenShareSum += row.greenPower / row.chargePower;
      greenShareCount += 1;
    }
  }

  const cells: PatternCell[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    for (let hour = 0; hour < 24; hour++) {
      const acc = cellAcc.get(`${weekday}:${hour}`) ?? { sampleCount: 0, chargeSum: 0, greenSum: 0 };
      const averages = finishAverage(acc);
      cells.push({
        weekday,
        hour,
        sampleCount: acc.sampleCount,
        avgChargePower: averages.avgChargePower,
        avgGreenPower: averages.avgGreenPower,
      });
    }
  }

  const hours: PatternHour[] = hourAcc.map((acc, hour) => {
    const averages = finishAverage(acc);
    return {
      hour,
      sampleCount: acc.sampleCount,
      avgChargePower: averages.avgChargePower,
      avgGreenPower: averages.avgGreenPower,
    };
  });

  let peakCell: PatternInsights["peakCell"] = null;
  let quietCell: PatternInsights["quietCell"] = null;
  let peakPower = -Infinity;
  let quietPower = Infinity;

  for (const cell of cells) {
    if (cell.avgChargePower == null) continue;
    if (cell.avgChargePower > peakPower) {
      peakPower = cell.avgChargePower;
      peakCell = { weekday: cell.weekday, hour: cell.hour };
    }
    if (cell.avgChargePower < quietPower) {
      quietPower = cell.avgChargePower;
      quietCell = { weekday: cell.weekday, hour: cell.hour };
    }
  }

  return {
    range,
    timezone: PATTERN_TIMEZONE,
    cells,
    hours,
    insights: {
      peakCell,
      quietCell,
      avgGreenShare: greenShareCount > 0 ? greenShareSum / greenShareCount : null,
    },
  };
};

export const closeDb = (): void => {
  sqlite.close();
};
