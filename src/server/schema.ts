import { integer, real, sqliteTable } from "drizzle-orm/sqlite-core";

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

export type SampleRow = typeof samples.$inferSelect;
