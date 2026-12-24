-- Zero the energy totals on the initial historical sample.
UPDATE `samples`
SET
	`charge_energy` = 0,
	`green_energy` = 0
WHERE `timestamp` = 1670886727;
