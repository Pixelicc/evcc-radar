import { customType, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const sqliteBoolean = customType<{ data: boolean; driverData: number }>({
  dataType: () => "boolean",
  toDriver: (value) => (value ? 1 : 0),
  fromDriver: (value) => value === 1,
});

export const samples = sqliteTable("samples", {
  timestamp: integer("timestamp").primaryKey(),
  totalClients: integer("total_clients").notNull(),
  activeClients: integer("active_clients").notNull(),
  totalInstances: integer("total_instances").notNull(),
  activeInstances: integer("active_instances").notNull(),
  chargePower: real("charge_power").notNull(),
  greenPower: real("green_power").notNull(),
  maxChargePower: real("max_charge_power").notNull(),
  maxGreenPower: real("max_green_power").notNull(),
  chargeEnergy: real("charge_energy").notNull(),
  greenEnergy: real("green_energy").notNull(),
});

export const sampleProvenance = sqliteTable("sample_provenance", {
  timestamp: integer("timestamp")
    .primaryKey()
    .references(() => samples.timestamp, { onDelete: "cascade" }),
  source: text("source").notNull(),
  backfilled: sqliteBoolean("backfilled").notNull().default(true),
});

export type SampleRow = typeof samples.$inferSelect;
