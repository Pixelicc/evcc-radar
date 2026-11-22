CREATE TABLE IF NOT EXISTS `samples` (
	`timestamp` integer PRIMARY KEY NOT NULL,
	`total_clients` integer NOT NULL,
	`active_clients` integer NOT NULL,
	`total_instances` integer NOT NULL,
	`active_instances` integer NOT NULL,
	`charge_power` real NOT NULL,
	`green_power` real NOT NULL,
	`max_charge_power` real NOT NULL,
	`max_green_power` real NOT NULL,
	`charge_energy` real NOT NULL,
	`green_energy` real NOT NULL
);
