import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { Database } from "bun:sqlite";
import { asc, count, desc, gte, max, min, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import type { EvccTotal, HistoryRange, Sample } from "../shared/types";
import { wToKw, whToKwh } from "../shared/units";
import { samples, type SampleRow } from "./schema";

const DB_PATH = join(import.meta.dir, "../../data/evcc-radar.db");
const MIGRATIONS_FOLDER = join(import.meta.dir, "../../drizzle");

mkdirSync(dirname(DB_PATH), { recursive: true });

const sqlite = new Database(DB_PATH);
sqlite.run("PRAGMA journal_mode = WAL;");

const db = drizzle({ client: sqlite, schema: { samples } });

migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

const RANGE_SEC: Record<Exclude<HistoryRange, "all">, number> = {
  "1h": 60 * 60,
  "24h": 24 * 60 * 60,
  "7d": 7 * 24 * 60 * 60,
  "30d": 30 * 24 * 60 * 60,
  "1y": 365 * 24 * 60 * 60,
};

const MAX_POINTS = 1000;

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
      chargeEnergy: whToKwh(data.chargeEnergy),
      greenEnergy: whToKwh(data.greenEnergy),
    })
    .onConflictDoNothing()
    .returning({ timestamp: samples.timestamp })
    .get();
  return inserted != null;
};

export const getLatest = (): Sample | null => {
  const row = db
    .select()
    .from(samples)
    .orderBy(desc(samples.timestamp))
    .limit(1)
    .get();
  return row ? rowToSample(row) : null;
};

export const getTotalSamples = (): number => {
  const row = db.select({ n: count() }).from(samples).get();
  return row?.n ?? 0;
};

const rangeFilter = (range: HistoryRange) =>
  range === "all"
    ? undefined
    : gte(samples.timestamp, Math.floor(Date.now() / 1000) - RANGE_SEC[range]);

export const getHistory = (range: HistoryRange): Sample[] => {
  const where = rangeFilter(range);
  const bounds = db
    .select({
      n: count(),
      minTimestamp: min(samples.timestamp),
      maxTimestamp: max(samples.timestamp),
    })
    .from(samples)
    .where(where)
    .get();

  if (!bounds?.n || bounds.minTimestamp == null || bounds.maxTimestamp == null) return [];

  if (bounds.n <= MAX_POINTS) {
    const rows = db
      .select()
      .from(samples)
      .where(where)
      .orderBy(asc(samples.timestamp))
      .all();
    return rows.map(rowToSample);
  }

  const span = bounds.maxTimestamp - bounds.minTimestamp;
  const bucketSec = Math.max(1, Math.ceil(span / MAX_POINTS));
  const bucket = sql<number>`cast((${samples.timestamp} - ${bounds.minTimestamp}) / ${bucketSec} as integer)`;

  const rows = db
    .select({
      timestamp: sql<number>`cast(round(avg(${samples.timestamp})) as integer)`.mapWith(Number),
      totalClients: sql<number>`cast(round(avg(${samples.totalClients})) as integer)`.mapWith(
        Number,
      ),
      activeClients: sql<number>`cast(round(avg(${samples.activeClients})) as integer)`.mapWith(
        Number,
      ),
      totalInstances: sql<number>`cast(round(avg(${samples.totalInstances})) as integer)`.mapWith(
        Number,
      ),
      activeInstances: sql<number>`cast(round(avg(${samples.activeInstances})) as integer)`.mapWith(
        Number,
      ),
      chargePower: sql<number>`avg(${samples.chargePower})`.mapWith(Number),
      greenPower: sql<number>`avg(${samples.greenPower})`.mapWith(Number),
      maxChargePower: sql<number>`avg(${samples.maxChargePower})`.mapWith(Number),
      maxGreenPower: sql<number>`avg(${samples.maxGreenPower})`.mapWith(Number),
      chargeEnergy: sql<number>`avg(${samples.chargeEnergy})`.mapWith(Number),
      greenEnergy: sql<number>`avg(${samples.greenEnergy})`.mapWith(Number),
    })
    .from(samples)
    .where(where)
    .groupBy(bucket)
    .orderBy(asc(bucket))
    .all();

  return rows;
};

export const closeDb = (): void => {
  sqlite.close();
};
