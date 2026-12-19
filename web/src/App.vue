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
        <p class="meta">{{ formatUpdated(latestTs) }}</p>
        <div class="panels" role="tablist" :aria-label="t('viewsAria')">
          <button
            v-for="panelOption in panels"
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
      <div class="header-actions">
        <div class="lang" role="group" :aria-label="t('languageAria')">
          <button
            type="button"
            :class="{ active: locale === 'en' }"
            aria-label="English"
            title="English"
            @click="setLocale('en')"
          >
            <svg class="lang-flag" viewBox="0 0 60 40" aria-hidden="true">
              <clipPath id="uk-flag-clip">
                <rect width="60" height="40" rx="1" />
              </clipPath>
              <g clip-path="url(#uk-flag-clip)">
                <rect width="60" height="40" fill="#012169" />
                <path d="M0 0l60 40M60 0 0 40" stroke="#fff" stroke-width="8" />
                <path d="M0 0l60 40M60 0 0 40" stroke="#C8102E" stroke-width="5" />
                <path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="13" />
                <path d="M30 0v40M0 20h60" stroke="#C8102E" stroke-width="7" />
              </g>
            </svg>
          </button>
          <button
            type="button"
            :class="{ active: locale === 'de' }"
            aria-label="Deutsch"
            title="Deutsch"
            @click="setLocale('de')"
          >
            <svg class="lang-flag" viewBox="0 0 60 40" aria-hidden="true">
              <rect width="60" height="40" fill="#FFCE00" />
              <rect width="60" height="26.67" fill="#DD0000" />
              <rect width="60" height="13.33" fill="#000" />
            </svg>
          </button>
        </div>
        <div v-if="panel === 'overview'" class="ranges" role="group" :aria-label="t('timeRangeAria')">
          <button v-for="r in RANGES" :key="r" type="button" :class="{ active: r === range }" @click="range = r">
            {{ rangeLabel(r) }}
          </button>
        </div>
        <label v-if="panel === 'overview' && (range === '1y' || range === 'all')" class="power-aggregation">
          <span>{{ t("dailyAggregation") }}</span>
          <select v-model="powerAggregation">
            <option value="min">{{ t("aggregationMin") }}</option>
            <option value="max">{{ t("aggregationMax") }}</option>
            <option value="average">{{ t("aggregationAverage") }}</option>
            <option value="median">{{ t("aggregationMedian") }}</option>
          </select>
        </label>
      </div>
    </header>

    <main>
      <p v-if="error" class="error">{{ error }}</p>

      <template v-if="panel === 'overview'">
        <TimeSeriesChart
          :title="t('clients')"
          :timestamps="timestamps"
          :series="clientsSeries"
          :show-points="range === '1h'"
          :date-only="range === '1y' || range === 'all'"
          integer-y-axis
        />
        <TimeSeriesChart
          :title="t('instances')"
          :timestamps="timestamps"
          :series="instancesSeries"
          :show-points="range === '1h'"
          :date-only="range === '1y' || range === 'all'"
          integer-y-axis
        />
        <TimeSeriesChart
          :title="t('power')"
          :timestamps="timestamps"
          :series="powerSeries"
          :show-points="range === '1h'"
          :date-only="range === '1y' || range === 'all'"
          unit="MW"
          shared-y-axis
        />
        <TimeSeriesChart
          :title="t('peakPower')"
          :timestamps="timestamps"
          :series="peakPowerSeries"
          :show-points="range === '1h'"
          :date-only="range === '1y' || range === 'all'"
          unit="MW"
          shared-y-axis
        />
        <TimeSeriesChart
          :title="t('energy')"
          :timestamps="timestamps"
          :series="energySeries"
          :show-points="range === '1h'"
          :date-only="range === '1y' || range === 'all'"
          unit="GWh"
        />
      </template>

      <PatternsPanel v-else :patterns="patterns" />
    </main>

    <div class="footer-bar">
      <div class="footer-links">
        <a class="link-btn" href="https://github.com/pixelicc/evcc-radar" rel="noopener" target="_blank"> GitHub </a>
        <a class="link-btn support" href="https://sponsor.evcc.io/" rel="noopener" target="_blank">
          {{ t("supportEvcc") }}
        </a>
      </div>
      <div class="footer-meta">
        <a class="link-btn" href="/api">{{ t("apiDocs") }}</a>
        <span v-if="totalSamples != null" class="link-btn datapoints">
          {{ formatDatapoints(totalSamples) }}
        </span>
      </div>
    </div>

    <p class="disclaimer">
      <strong>{{ t("disclaimerLabel") }}</strong>
      {{ t("disclaimerBefore") }}
      <strong>{{ t("disclaimerEmphasis") }}</strong>
      <a :href="locale === 'de' ? 'https://evcc.io/de' : 'https://evcc.io/en'" rel="noopener" target="_blank">EVCC</a
      >{{ t("disclaimerAfter") }}
    </p>
    <ServerPowerMix />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type {
  HistoryRange,
  HistoryResponse,
  LatestResponse,
  PatternsResponse,
  PowerAggregation,
  Sample,
} from "../../src/shared/types";
import { kwToMw, kwhToGwh } from "../../src/shared/units";
import { COLORS } from "./colors";
import { intlLocale, locale, setLocale, t } from "./i18n";
import { logger } from "./logger";
import ServerPowerMix from "./ServerPowerMix.vue";
import PatternsPanel from "./PatternsPanel.vue";
import TimeSeriesChart, { type SeriesDef } from "./TimeSeriesChart.vue";

type PanelId = "overview" | "patterns";

const RANGES: HistoryRange[] = ["1h", "24h", "7d", "30d", "1y", "all"];

const panels = computed(() => [
  { id: "overview" as const, label: t("overview") },
  { id: "patterns" as const, label: t("patterns") },
]);

const panelFromHash = (): PanelId => (window.location.hash === "#patterns" ? "patterns" : "overview");

const RANGE_KEYS = {
  "1h": "range1h",
  "24h": "range24h",
  "7d": "range7d",
  "30d": "range30d",
  "1y": "range1y",
  all: "rangeAll",
} as const;

const rangeLabel = (r: HistoryRange): string => t(RANGE_KEYS[r]);

const formatUpdated = (timestamp: number | null): string => {
  if (!timestamp) return t("waitingFirstSample");
  const time = new Date(timestamp * 1000).toLocaleString(intlLocale.value, {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  });
  return t("updated", { time });
};

const formatDatapoints = (n: number): string => t("datapoints", { n: n.toLocaleString(intlLocale.value) });

const panel = ref<PanelId>(panelFromHash());
const range = ref<HistoryRange>("24h");
const powerAggregation = ref<PowerAggregation>("average");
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

const load = async (r: HistoryRange, aggregation: PowerAggregation) => {
  try {
    const aggregationPath = r === "1y" || r === "all" ? `/${aggregation}` : "";
    const [histRes, latestRes, patternsRes] = await Promise.all([
      fetch(`/api/history/${r}${aggregationPath}`),
      fetch("/api/latest"),
      fetch("/api/patterns/all"),
    ]);
    if (!histRes.ok || !latestRes.ok || !patternsRes.ok) {
      throw new Error(t("apiRequestFailed"));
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
    const message = err instanceof Error ? err.message : t("failedToLoad");
    error.value = message;
    logger.error("App", `Failed to load: ${message}`);
  }
};

let pollId: ReturnType<typeof setInterval> | null = null;

watch(
  () => [range.value, powerAggregation.value] as const,
  ([r, aggregation]) => {
    void load(r, aggregation);
    if (pollId) clearInterval(pollId);
    pollId = setInterval(() => void load(r, aggregation), 60_000);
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
    label: t("totalClients"),
    color: COLORS.navy,
    values: samples.value.map((s) => s.totalClients),
  },
  {
    label: t("activeClients"),
    color: COLORS.green,
    values: samples.value.map((s) => s.activeClients),
  },
]);

const instancesSeries = computed((): SeriesDef[] => [
  {
    label: t("totalInstances"),
    color: COLORS.navy,
    values: samples.value.map((s) => s.totalInstances),
  },
  {
    label: t("activeInstances"),
    color: COLORS.orange,
    values: samples.value.map((s) => s.activeInstances),
  },
]);

const powerSeries = computed((): SeriesDef[] => [
  {
    label: t("chargePower"),
    color: COLORS.darkGreen,
    values: samples.value.map((s) => kwToMw(s.chargePower)),
  },
  {
    label: t("greenPower"),
    color: COLORS.green,
    values: samples.value.map((s) => kwToMw(s.greenPower)),
  },
]);

const peakPowerSeries = computed((): SeriesDef[] => [
  {
    label: t("peakChargePower"),
    color: COLORS.orange,
    values: samples.value.map((s) => kwToMw(s.maxChargePower)),
  },
  {
    label: t("peakGreenPower"),
    color: COLORS.yellow,
    values: samples.value.map((s) => kwToMw(s.maxGreenPower)),
  },
]);

const energySeries = computed((): SeriesDef[] => [
  {
    label: t("chargeEnergy"),
    color: COLORS.darkGreen,
    values: samples.value.map((s) => kwhToGwh(s.chargeEnergy)),
  },
  {
    label: t("greenEnergy"),
    color: COLORS.green,
    values: samples.value.map((s) => kwhToGwh(s.greenEnergy)),
  },
]);
</script>
