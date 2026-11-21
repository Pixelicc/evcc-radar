<template>
  <div class="page">
    <header class="header">
      <div>
        <div class="brand">
          <svg class="bolt" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M13.2 2.1 4.8 13.4h6.1l-1.5 8.5 9.8-12.8h-6.2l1.2-7z"
            />
          </svg>
          <h1>
            EVCC - <span class="radar">Radar</span>
          </h1>
        </div>
        <p class="meta">Updated {{ formatUpdated(latestTs) }}</p>
      </div>
      <div class="ranges" role="group" aria-label="Time range">
        <button
          v-for="r in RANGES"
          :key="r"
          type="button"
          :class="{ active: r === range }"
          @click="range = r"
        >
          {{ r }}
        </button>
      </div>
    </header>

    <p v-if="error" class="error">{{ error }}</p>

    <TimeSeriesChart title="Clients" :timestamps="timestamps" :series="clientsSeries" />
    <TimeSeriesChart title="Instances" :timestamps="timestamps" :series="instancesSeries" />
    <TimeSeriesChart title="Power" :timestamps="timestamps" :series="powerSeries" unit="MW" />
    <TimeSeriesChart
      title="Peak power"
      :timestamps="timestamps"
      :series="peakPowerSeries"
      unit="MW"
    />
    <TimeSeriesChart title="Energy" :timestamps="timestamps" :series="energySeries" unit="MWh" />

    <div class="footer-bar">
      <div class="footer-links">
        <a
          class="link-btn"
          href="https://github.com/pixelicc/evcc-radar"
          rel="noopener"
          target="_blank"
        >
          GitHub
        </a>
        <a
          class="link-btn support"
          href="https://sponsor.evcc.io/"
          rel="noopener"
          target="_blank"
        >
          Support EVCC
        </a>
      </div>
      <span v-if="totalSamples != null" class="link-btn datapoints">
        {{ formatDatapoints(totalSamples) }}
      </span>
    </div>

    <p class="disclaimer">
      <strong>Disclaimer:</strong> EVCC - Radar is an independent project and is
      <strong>not affiliated with or endorsed by </strong>
      <a href="https://evcc.io/en" rel="noopener" target="_blank">EVCC</a>.
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import type { HistoryRange, HistoryResponse, LatestResponse, Sample } from "../../src/shared/types";
import { kwToMw, kwhToMwh } from "../../src/shared/units";
import { COLORS } from "./colors";
import { logger } from "./logger";
import TimeSeriesChart, { type SeriesDef } from "./TimeSeriesChart.vue";

const RANGES: HistoryRange[] = ["1h", "24h", "7d", "30d", "1y", "all"];

const formatUpdated = (timestamp: number | null): string => {
  if (!timestamp) return "waiting for first sample";
  return new Date(timestamp * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const formatDatapoints = (n: number): string => `Collected ${n.toLocaleString()} Datapoints`;

const range = ref<HistoryRange>("24h");
const samples = ref<Sample[]>([]);
const latestTs = ref<number | null>(null);
const totalSamples = ref<number | null>(null);
const error = ref<string | null>(null);

const load = async (r: HistoryRange) => {
  try {
    const [histRes, latestRes] = await Promise.all([
      fetch(`/api/history/${r}`),
      fetch("/api/latest"),
    ]);
    if (!histRes.ok || !latestRes.ok) {
      throw new Error("API request failed");
    }
    const hist = (await histRes.json()) as HistoryResponse;
    const latest = (await latestRes.json()) as LatestResponse;
    samples.value = hist.samples;
    latestTs.value = latest.sample?.timestamp ?? null;
    totalSamples.value = latest.totalSamples;
    error.value = null;
    logger.info(
      "App",
      `loaded range=${r} samples=${hist.samples.length} total=${latest.totalSamples}`,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load";
    error.value = message;
    logger.error("App", message);
  }
};

let pollId: ReturnType<typeof setInterval> | null = null;

watch(
  range,
  (r) => {
    void load(r);
    if (pollId) clearInterval(pollId);
    pollId = setInterval(() => void load(r), 30_000);
  },
  { immediate: true },
);

onUnmounted(() => {
  if (pollId) clearInterval(pollId);
});

const timestamps = computed(() => samples.value.map((s) => s.timestamp));

const clientsSeries = computed((): SeriesDef[] => [
  {
    label: "Total clients",
    color: COLORS.navy,
    values: samples.value.map((s) => s.totalClients),
  },
  {
    label: "Active clients",
    color: COLORS.green,
    values: samples.value.map((s) => s.activeClients),
  },
]);

const instancesSeries = computed((): SeriesDef[] => [
  {
    label: "Total instances",
    color: COLORS.navy,
    values: samples.value.map((s) => s.totalInstances),
  },
  {
    label: "Active instances",
    color: COLORS.orange,
    values: samples.value.map((s) => s.activeInstances),
  },
]);

const powerSeries = computed((): SeriesDef[] => [
  {
    label: "Charge power",
    color: COLORS.darkGreen,
    values: samples.value.map((s) => kwToMw(s.chargePower)),
  },
  {
    label: "Green power",
    color: COLORS.green,
    values: samples.value.map((s) => kwToMw(s.greenPower)),
  },
]);

const peakPowerSeries = computed((): SeriesDef[] => [
  {
    label: "Peak charge power",
    color: COLORS.orange,
    values: samples.value.map((s) => kwToMw(s.maxChargePower)),
  },
  {
    label: "Peak green power",
    color: COLORS.yellow,
    values: samples.value.map((s) => kwToMw(s.maxGreenPower)),
  },
]);

const energySeries = computed((): SeriesDef[] => [
  {
    label: "Charge energy",
    color: COLORS.darkGreen,
    values: samples.value.map((s) => kwhToMwh(s.chargeEnergy)),
  },
  {
    label: "Green energy",
    color: COLORS.green,
    values: samples.value.map((s) => kwhToMwh(s.greenEnergy)),
  },
]);
</script>