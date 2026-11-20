import type { EvccTotal } from "../shared/types";
import { insertSample } from "./db";
import { logger } from "./logger";

const EVCC_URL = "https://api.evcc.io/v1/total";
const INTERVAL_MS = 60_000;

function isEvccTotal(value: unknown): value is EvccTotal {
  if (!value || typeof value !== "object") return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.totalClients === "number" &&
    typeof o.activeClients === "number" &&
    typeof o.totalInstances === "number" &&
    typeof o.activeInstances === "number" &&
    typeof o.chargePower === "number" &&
    typeof o.greenPower === "number" &&
    typeof o.maxChargePower === "number" &&
    typeof o.maxGreenPower === "number" &&
    typeof o.chargeEnergy === "number" &&
    typeof o.greenEnergy === "number"
  );
}

export async function poll(): Promise<boolean> {
  try {
    const res = await fetch(EVCC_URL);
    if (!res.ok) {
      logger.error("Poller", `HTTP ${res.status}`);
      return false;
    }
    const data: unknown = await res.json();
    if (!isEvccTotal(data)) {
      logger.error("Poller", "unexpected payload shape");
      return false;
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const inserted = insertSample(timestamp, data);
    if (inserted) {
      logger.info(
        "Poller",
        `sample ${new Date(timestamp * 1000).toISOString()} chargePower=${(data.chargePower / 1000).toFixed(1)} kW (stored)`,
      );
    }
    return inserted;
  } catch (err) {
    logger.error("Poller", `fetch failed: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}

export function startPoller(): ReturnType<typeof setInterval> {
  void poll();
  return setInterval(poll, INTERVAL_MS);
}
