-- Energy from api.evcc.io/v1/total is already kWh; older rows were stored as Wh/1000.
-- Only scale rows still in the old magnitude (~7e4); correct kWh values are ~7e7.
UPDATE `samples` SET
  `charge_energy` = `charge_energy` * 1000,
  `green_energy` = `green_energy` * 1000
WHERE `charge_energy` < 1000000;
