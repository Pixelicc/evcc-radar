<template>
  <div class="patterns-panel">
    <section class="chart patterns-section">
      <h2>Charging patterns</h2>
      <p class="patterns-subtitle">Typical load shape from all gathered samples · Timezone: Europe/Berlin</p>
      <div v-if="patterns" class="pattern-insights">
        <div class="pattern-insight">
          <span class="pattern-insight-label">Peak</span>
          <span class="pattern-insight-value">{{ formatSlot(patterns.insights.peakCell) }}</span>
        </div>
        <div class="pattern-insight">
          <span class="pattern-insight-label">Quiet</span>
          <span class="pattern-insight-value">{{ formatSlot(patterns.insights.quietCell) }}</span>
        </div>
        <div class="pattern-insight">
          <span class="pattern-insight-label">Green share</span>
          <span class="pattern-insight-value">{{ formatGreenShare(patterns.insights.avgGreenShare) }}</span>
        </div>
      </div>
      <p v-else class="empty">No pattern data yet — polling every 60s.</p>
    </section>

    <PatternHeatmap v-if="patterns" :cells="patterns.cells" :timezone="patterns.timezone" />
    <HourlyPatternChart
      v-if="patterns"
      :title="`Typical day (Timezone: ${patterns.timezone})`"
      :hours="patterns.hours"
      unit="MW"
    />
  </div>
</template>

<script setup lang="ts">
import type { PatternSlot, PatternsResponse } from "../../src/shared/types";
import HourlyPatternChart from "./HourlyPatternChart.vue";
import PatternHeatmap from "./PatternHeatmap.vue";

defineProps<{
  patterns: PatternsResponse | null;
}>();

const WEEKDAY_LABELS = Array.from({ length: 7 }, (_, i) =>
  new Date(Date.UTC(1970, 0, 5 + i)).toLocaleDateString(undefined, {
    weekday: "long",
    timeZone: "UTC",
  }),
);

const formatSlot = (slot: PatternSlot | null): string => {
  if (!slot) return "—";
  const day = WEEKDAY_LABELS[slot.weekday] ?? `Day ${slot.weekday}`;
  return `${day} ${slot.hour}:00`;
};

const formatGreenShare = (share: number | null): string => {
  if (share == null) return "—";
  return `${(share * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
};
</script>
