-- Zero out energy totals on backfilled snapshots between July 2023 and February 2026
-- that were inflated by corrupted upstream meter readings before EVCC's July 2026 purge (evcc-io/evcc#32159).
UPDATE `samples`
SET
	`charge_energy` = 0,
	`green_energy` = 0
WHERE `timestamp` IN (
	1688500499,
	1706780380,
	1713469320,
	1715387939,
	1720982566,
	1722588207,
	1723819145,
	1727282452,
	1728041752,
	1733343603,
	1733479552,
	1733857359,
	1738448235,
	1741478766,
	1743190825,
	1744358647,
	1745243677,
	1745770432,
	1747172756,
	1747385210,
	1749751415,
	1750113128,
	1750426380,
	1754366320,
	1754578752,
	1754938557,
	1755027175,
	1755804993,
	1756332015,
	1758297925,
	1759436086,
	1762261120,
	1765314574,
	1765314584,
	1765794423,
	1767213543,
	1770915804,
	1771118559
)
AND EXISTS (
	SELECT 1
	FROM `sample_provenance`
	WHERE `sample_provenance`.`timestamp` = `samples`.`timestamp`
		AND `sample_provenance`.`backfilled` = 1
);
