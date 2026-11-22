<template>
  <div class="page">
    <header class="header">
      <div>
        <div class="brand">
          <svg class="bolt" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M13.2 2.1 4.8 13.4h6.1l-1.5 8.5 9.8-12.8h-6.2l1.2-7z" />
          </svg>
          <h1>EVCC - <span class="radar">Radar</span></h1>
        </div>
        <p class="meta">Updated {{ formatUpdated(latestTs) }}</p>
        <div class="panels" role="tablist" aria-label="Views">
          <button
            v-for="panelOption in PANELS"
            :key="panelOption.id"
            type="button"
            role="tab"
            :aria-selected="panel === panelOption.id"
            :class="{ active: panel === panelOption.id }"
            @click="setPanel(panelOption.id)"
          >
            {{ panelOption.label }}
          </button>
        </div>
      </div>
      <div v-if="panel === 'overview'" class="ranges" role="group" aria-label="Time range">
        <button v-for="r in RANGES" :key="r" type="button" :class="{ active: r === range }" @click="range = r">
          {{ r }}
        </button>
      </div>
    </header>

    <p v-if="error" class="error">{{ error }}</p>

    <template v-if="panel === 'overview'">
      <TimeSeriesChart title="Clients" :timestamps="timestamps" :series="clientsSeries" />
      <TimeSeriesChart title="Instances" :timestamps="timestamps" :series="instancesSeries" />
      <TimeSeriesChart title="Power" :timestamps="timestamps" :series="powerSeries" unit="MW" />
      <TimeSeriesChart title="Peak power" :timestamps="timestamps" :series="peakPowerSeries" unit="MW" />
      <TimeSeriesChart title="Energy" :timestamps="timestamps" :series="energySeries" unit="GWh" />
    </template>

    <PatternsPanel v-else :patterns="patterns" />

    <div class="footer-bar">
      <div class="footer-links">
        <a class="link-btn" href="https://github.com/pixelicc/evcc-radar" rel="noopener" target="_blank"> GitHub </a>
        <a class="link-btn support" href="https://sponsor.evcc.io/" rel="noopener" target="_blank"> Support EVCC </a>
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
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { HistoryRange, HistoryResponse, LatestResponse, PatternsResponse, Sample } from "../../src/shared/types";
import { kwToMw, kwhToGwh } from "../../src/shared/units";
import { COLORS } from "./colors";
import { logger } from "./logger";
import PatternsPanel from "./PatternsPanel.vue";
import TimeSeriesChart, { type SeriesDef } from "./TimeSeriesChart.vue";

type PanelId = "overview" | "patterns";

const RANGES: HistoryRange[] = ["1h", "24h", "7d", "30d", "1y", "all"];
const PANELS: { id: PanelId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "patterns", label: "Patterns" },
];

const panelFromHash = (): PanelId => (window.location.hash === "#patterns" ? "patterns" : "overview");

const formatUpdated = (timestamp: number | null): string => {
  if (!timestamp) return "waiting for first sample";
  return new Date(timestamp * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const formatDatapoints = (n: number): string => `Collected ${n.toLocaleString()} Datapoints`;

const panel = ref<PanelId>(panelFromHash());
const range = ref<HistoryRange>("24h");
const samples = ref<Sample[]>([]);
const patterns = ref<PatternsResponse | null>(null);
const latestTs = ref<number | null>(null);
const totalSamples = ref<number | null>(null);
const error = ref<string | null>(null);

const setPanel = (next: PanelId) => {
  panel.value = next;
  const hash = next === "patterns" ? "#patterns" : "";
  if (window.location.hash !== hash) {
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
  }
};

const onHashChange = () => {
  panel.value = panelFromHash();
};

const load = async (r: HistoryRange) => {
  try {
    const [histRes, latestRes, patternsRes] = await Promise.all([
      fetch(`/api/history/${r}`),
      fetch("/api/latest"),
      fetch("/api/patterns/all"),
    ]);
    if (!histRes.ok || !latestRes.ok || !patternsRes.ok) {
      throw new Error("API request failed");
    }
    const hist = (await histRes.json()) as HistoryResponse;
    const latest = (await latestRes.json()) as LatestResponse;
    const nextPatterns = (await patternsRes.json()) as PatternsResponse;
    samples.value = hist.samples;
    patterns.value = nextPatterns;
    latestTs.value = latest.sample?.timestamp ?? null;
    totalSamples.value = latest.totalSamples;
    error.value = null;
    logger.info("App", `Range=${r} Samples=${hist.samples.length} Total=${latest.totalSamples} (Loaded)`);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load";
    error.value = message;
    logger.error("App", `Failed to load: ${message}`);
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

onMounted(() => {
  window.addEventListener("hashchange", onHashChange);
});

onUnmounted(() => {
  window.removeEventListener("hashchange", onHashChange);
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
    values: samples.value.map((s) => kwhToGwh(s.chargeEnergy)),
  },
  {
    label: "Green energy",
    color: COLORS.green,
    values: samples.value.map((s) => kwhToGwh(s.greenEnergy)),
  },
]);
</script>
