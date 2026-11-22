<template>
  <div class="patterns-panel">
    <section class="chart patterns-section">
      <h2>{{ t("chargingPatterns") }}</h2>
      <p class="patterns-subtitle">{{ t("patternsSubtitle", { tz: "Europe/Berlin" }) }}</p>
      <div v-if="patterns" class="pattern-insights">
        <div class="pattern-insight">
          <span class="pattern-insight-label">{{ t("peak") }}</span>
          <span class="pattern-insight-value">{{ formatSlot(patterns.insights.peakCell) }}</span>
        </div>
        <div class="pattern-insight">
          <span class="pattern-insight-label">{{ t("quiet") }}</span>
          <span class="pattern-insight-value">{{ formatSlot(patterns.insights.quietCell) }}</span>
        </div>
        <div class="pattern-insight">
          <span class="pattern-insight-label">{{ t("greenShare") }}</span>
          <span class="pattern-insight-value">{{ formatGreenShare(patterns.insights.avgGreenShare) }}</span>
        </div>
      </div>
      <p v-else class="empty">{{ t("noPatternData") }}</p>
    </section>

    <PatternHeatmap v-if="patterns" :cells="patterns.cells" :timezone="patterns.timezone" />
    <HourlyPatternChart
      v-if="patterns"
      :title="t('typicalDay', { tz: patterns.timezone })"
      :hours="patterns.hours"
      unit="MW"
    />
  </div>
</template>

<script setup lang="ts">
import type { PatternSlot, PatternsResponse } from "../../src/shared/types";
import HourlyPatternChart from "./HourlyPatternChart.vue";
import { intlLocale, t, weekdayLabels } from "./i18n";
import PatternHeatmap from "./PatternHeatmap.vue";

defineProps<{
  patterns: PatternsResponse | null;
}>();

const WEEKDAY_LABELS = weekdayLabels("long");

const formatSlot = (slot: PatternSlot | null): string => {
  if (!slot) return "—";
  const day = WEEKDAY_LABELS.value[slot.weekday] ?? t("dayFallback", { n: slot.weekday });
  return `${day} ${slot.hour}:00`;
};

const formatGreenShare = (share: number | null): string => {
  if (share == null) return "—";
  return `${(share * 100).toLocaleString(intlLocale.value, { maximumFractionDigits: 1 })}%`;
};
</script>
