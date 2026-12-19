<template>
  <details ref="details" class="server-power" @toggle="syncPolling">
    <summary>{{ t("serverPower") }}</summary>
    <div v-if="metrics" class="server-power-popover" role="group" :aria-label="t('powerBreakdown')">
      <div class="server-power-bar" aria-hidden="true">
        <span
          v-for="source in sources"
          :key="source"
          :class="source"
          :style="{ width: `${Math.min(100, Math.max(0, metrics.power.breakdown[source]))}%` }"
        />
      </div>
      <div class="server-power-sources">
        <div v-for="source in sources" :key="source">
          <span><i :class="source" />{{ t(source) }}</span>
          <strong>{{ format(metrics.power.breakdown[source]) }}%</strong>
        </div>
      </div>
    </div>
    <p v-else-if="error" class="server-power-popover server-power-error">{{ t("serverPowerUnavailable") }}</p>
  </details>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { intlLocale, t } from "./i18n";
import { logger } from "./logger";

type Source = "solar" | "batteries" | "grid";
type Metrics = { power: { breakdown: Record<Source, number> } };

const sources: Source[] = ["solar", "batteries", "grid"];
const metrics = ref<Metrics | null>(null);
const error = ref(false);
const details = ref<HTMLDetailsElement | null>(null);
const format = (value: number) => value.toLocaleString(intlLocale.value, { maximumFractionDigits: 2 });

const load = async () => {
  if (!details.value?.open) return;
  try {
    const response = await fetch("https://api.pixelic.dev/v2/homelab/metrics");
    if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
    const result = (await response.json()) as Metrics;
    if (!details.value?.open) return;
    metrics.value = result;
    error.value = false;
    const { solar, batteries, grid } = result.power.breakdown;
    logger.info("App", `ServerEnergyMix Solar=${solar}% Batteries=${batteries}% Grid=${grid}% (Loaded)`);
  } catch (cause) {
    metrics.value = null;
    error.value = true;
    logger.error(
      "App",
      `Failed to load server energy mix: ${cause instanceof Error ? cause.message : "Unknown error"}`,
    );
  }
};

let pollId: ReturnType<typeof setInterval> | null = null;
const syncPolling = () => {
  if (details.value?.open) {
    if (!pollId) {
      error.value = false;
      void load();
      pollId = setInterval(() => void load(), 60_000);
    }
  } else {
    if (pollId) clearInterval(pollId);
    pollId = null;
  }
};

onUnmounted(() => {
  if (pollId) clearInterval(pollId);
});
</script>
