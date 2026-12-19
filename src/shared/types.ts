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

export type PowerAggregation = "min" | "max" | "average" | "median";

export type LatestResponse = {
  sample: Sample | null;
  totalSamples: number;
  totalSamplesFormatted: string;
};

export type HistoryResponse = {
  range: HistoryRange;
  samples: Sample[];
};

export type PatternCell = {
  weekday: number;
  hour: number;
  sampleCount: number;
  avgChargePower: number | null;
  avgGreenPower: number | null;
};

export type PatternHour = {
  hour: number;
  sampleCount: number;
  avgChargePower: number | null;
  avgGreenPower: number | null;
};

export type PatternSlot = {
  weekday: number;
  hour: number;
};

export type PatternInsights = {
  peakCell: PatternSlot | null;
  quietCell: PatternSlot | null;
  avgGreenShare: number | null;
};

export type PatternsResponse = {
  range: HistoryRange;
  timezone: "Europe/Berlin";
  cells: PatternCell[];
  hours: PatternHour[];
  insights: PatternInsights;
};
