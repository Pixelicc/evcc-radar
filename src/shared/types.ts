export type EvccTotal = {
  totalClients: number;
  activeClients: number;
  totalInstances: number;
  activeInstances: number;
  chargePower: number;
  greenPower: number;
  maxChargePower: number;
  maxGreenPower: number;
  chargeEnergy: number;
  greenEnergy: number;
};

export type Sample = {
  timestamp: number;
  totalClients: number;
  activeClients: number;
  totalInstances: number;
  activeInstances: number;
  chargePower: number;
  greenPower: number;
  maxChargePower: number;
  maxGreenPower: number;
  chargeEnergy: number;
  greenEnergy: number;
};

export type HistoryRange = "1h" | "24h" | "7d" | "30d" | "1y" | "all";

export type LatestResponse = {
  sample: Sample | null;
  totalSamples: number;
  totalSamplesFormatted: string;
};

export type HistoryResponse = {
  range: HistoryRange;
  samples: Sample[];
};
