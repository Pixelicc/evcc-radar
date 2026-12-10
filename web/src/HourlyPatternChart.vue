<template>
  <section class="chart">
    <template v-if="!hasData">
      <h2>{{ title }}</h2>
      <p class="empty">{{ t("noPatternData") }}</p>
    </template>
    <div v-else ref="rootRef" />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import uPlot, { type AlignedData, type Options } from "uplot";
import "uplot/dist/uPlot.min.css";
import type { PatternHour } from "../../src/shared/types";
import { kwToMw } from "../../src/shared/units";
import { NARROW_AXIS_FONT, narrowYAxisSize } from "./chartAxes";
import { COLORS, rgba } from "./colors";
import { intlLocale, locale, t } from "./i18n";

const props = defineProps<{
  title: string;
  hours: PatternHour[];
  unit?: string;
}>();

const NARROW_PX = 520;

const rootRef = ref<HTMLDivElement | null>(null);
let plot: uPlot | null = null;
let resizeObserver: ResizeObserver | null = null;
let lastNarrow = false;
let mounted = false;
let buildVersion = 0;

const orderedHours = computed(() => {
  const byHour = new Map(props.hours.map((h) => [h.hour, h]));
  return Array.from({ length: 24 }, (_, hour) => {
    return (
      byHour.get(hour) ?? {
        hour,
        sampleCount: 0,
        avgChargePower: null,
        avgGreenPower: null,
      }
    );
  });
});

const hasData = computed(() => orderedHours.value.some((h) => h.sampleCount > 0 && h.avgChargePower != null));

const formatLocalizedNumber = (value: number | null | undefined, compact = false): string => {
  if (value == null || Number.isNaN(value)) return "—";
  if (compact && Math.abs(value) >= 1_000) {
    return value.toLocaleString(intlLocale.value, {
      notation: "compact",
      maximumFractionDigits: 1,
    });
  }
  return value.toLocaleString(intlLocale.value, { maximumFractionDigits: 2 });
};

const destroyPlot = () => {
  buildVersion++;
  resizeObserver?.disconnect();
  resizeObserver = null;
  plot?.destroy();
  plot = null;
};

const buildPlot = async () => {
  destroyPlot();
  if (!mounted || !hasData.value) return;
  const version = buildVersion;
  await nextTick();
  if (version !== buildVersion || !mounted || !hasData.value) return;
  const el = rootRef.value;
  if (!el) return;

  const width = el.clientWidth || 640;
  const narrow = width < NARROW_PX;
  lastNarrow = narrow;

  const xs = orderedHours.value.map((h) => h.hour);
  const charge = orderedHours.value.map((h) => (h.avgChargePower == null ? null : kwToMw(h.avgChargePower)));
  const green = orderedHours.value.map((h) => (h.avgGreenPower == null ? null : kwToMw(h.avgGreenPower)));
  const data: AlignedData = [xs, charge, green];
  const yAxisSize = narrow ? narrowYAxisSize : 56;
  const height = narrow ? 210 : 240;

  const seriesMeta = [
    { label: t("avgChargePower"), color: COLORS.darkGreen },
    { label: t("avgGreenPower"), color: COLORS.green },
  ] as const;

  const opts: Options = {
    width,
    height,
    title: narrow && props.unit ? `${props.title} (${props.unit})` : props.title,
    cursor: { show: true },
    scales: {
      x: { time: false, range: [0, 23] },
      y0: {},
      y1: {},
    },
    axes: [
      {
        stroke: COLORS.navy.hex,
        grid: { stroke: rgba(COLORS.navy, 0.1), width: 1 },
        ticks: { stroke: rgba(COLORS.navy, 0.2) },
        space: narrow ? 36 : 44,
        size: 40,
        values: (_u, splits) => splits.map((v) => `${Math.round(v)}`),
      },
      {
        scale: "y0",
        side: 3,
        stroke: seriesMeta[0].color.hex,
        grid: { stroke: rgba(COLORS.navy, 0.1), width: 1 },
        ticks: { stroke: rgba(seriesMeta[0].color, 0.45) },
        size: yAxisSize,
        ...(narrow ? { font: NARROW_AXIS_FONT } : {}),
        label: narrow ? undefined : props.unit,
        labelSize: narrow ? 0 : 18,
        values: (_u, splits) => splits.map((v) => formatLocalizedNumber(v, narrow)),
      },
      {
        scale: "y1",
        side: 1,
        stroke: seriesMeta[1].color.hex,
        grid: { show: false },
        ticks: { stroke: rgba(seriesMeta[1].color, 0.45) },
        size: yAxisSize,
        ...(narrow ? { font: NARROW_AXIS_FONT } : {}),
        values: (_u, splits) => splits.map((v) => formatLocalizedNumber(v, narrow)),
      },
    ],
    series: [
      {
        label: t("hour"),
        value: (_u, raw) => (raw == null ? "—" : `${Math.round(raw)}:00`),
      },
      ...seriesMeta.map((s, i) => ({
        label: s.label,
        scale: `y${i}`,
        stroke: s.color.hex,
        width: 2.25,
        fill: rgba(s.color, i === 0 ? 0.16 : 0.1),
        spanGaps: false,
        points: { show: true, size: 5, fill: s.color.hex },
        value: (_u: uPlot, raw: number | null) => formatLocalizedNumber(raw),
      })),
    ],
    legend: { show: true, live: true },
  };

  plot = new uPlot(opts, data, el);

  resizeObserver = new ResizeObserver(() => {
    if (!rootRef.value || !plot) return;
    const nextWidth = rootRef.value.clientWidth;
    if (nextWidth < NARROW_PX !== lastNarrow) {
      void buildPlot();
      return;
    }
    plot.setSize({
      width: nextWidth,
      height: nextWidth < NARROW_PX ? 210 : 240,
    });
  });
  resizeObserver.observe(el);
};

onMounted(() => {
  mounted = true;
  void buildPlot();
});

watch(
  () => [props.title, props.hours, props.unit, locale.value] as const,
  () => {
    void buildPlot();
  },
  { deep: true },
);

onBeforeUnmount(() => {
  mounted = false;
  destroyPlot();
});
</script>
