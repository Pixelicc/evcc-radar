<template>
  <section class="chart time-series-chart">
    <template v-if="timestamps.length === 0">
      <h2>{{ title }}</h2>
      <p class="empty">{{ t("noSamples") }}</p>
    </template>
    <div v-else ref="rootRef" />
  </section>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import uPlot, { type AlignedData, type Options } from "uplot";
import "uplot/dist/uPlot.min.css";
import { NARROW_AXIS_FONT, narrowYAxisSize } from "./chartAxes";
import { COLORS, rgba, type PaletteColor } from "./colors";
import { intlLocale, locale, t } from "./i18n";

export type SeriesDef = {
  label: string;
  color: PaletteColor;
  values: (number | null)[];
};

const props = defineProps<{
  title: string;
  timestamps: number[];
  series: SeriesDef[];
  unit?: string;
  sharedYAxis?: boolean;
  integerYAxis?: boolean;
  showPoints?: boolean;
  dateOnly?: boolean;
}>();

const NARROW_PX = 520;
const INTEGER_INCREMENTS = Array.from({ length: 32 }, (_, exponent) =>
  [1, 2, 2.5, 5].map((multiple) => multiple * 10 ** exponent).filter(Number.isInteger),
).flat();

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

const formatAxisTimes = (splits: number[], incrSec: number, spanSec: number): string[] => {
  const multiDay = spanSec >= 86_400;
  const longRange = spanSec >= 7 * 86_400;
  let previousDayKey = "";

  return splits.map((tsSec) => {
    const d = new Date(tsSec * 1000);

    if (incrSec >= 86_400 || (longRange && incrSec >= 12 * 3_600)) {
      return d.toLocaleDateString(intlLocale.value, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }

    const time = d.toLocaleTimeString(intlLocale.value, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    if (!(multiDay || incrSec >= 3_600)) return time;

    const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const showDate = dayKey !== previousDayKey;
    previousDayKey = dayKey;
    if (!showDate) return time;

    const date = d.toLocaleDateString(intlLocale.value, { month: "short", day: "numeric" });
    return `${date}\n${time}`;
  });
};

const formatLegendTime = (tsSec: number, spanSec: number, dateOnly = false): string => {
  if (dateOnly) {
    return new Date(tsSec * 1000).toLocaleDateString(intlLocale.value, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
  const [label] = formatAxisTimes([tsSec], 1, spanSec);
  return (label ?? "—").replaceAll("\n", ", ");
};

const timeSpanSec = (timestamps: number[]): number =>
  timestamps.length >= 2 ? timestamps[timestamps.length - 1]! - timestamps[0]! : 0;

const livePlots = new Set<uPlot>();

const cursorAtLatest = (u: uPlot): void => {
  const xs = u.data[0];
  if (!xs || xs.length === 0) return;
  const idx = xs.length - 1;
  const left = Math.round(u.valToPos(xs[idx]!, "x"));
  u.setLegend({ idx });
  u.setCursor({ left, top: u.over.clientHeight / 2 });
};

const snapAllToLatest = (): void => {
  for (const u of livePlots) cursorAtLatest(u);
};

const isCursorHideSync = (type: string, x: number): boolean => type === "mousemove" && x < 0;

const rootRef = ref<HTMLDivElement | null>(null);
let plot: uPlot | null = null;
let resizeObserver: ResizeObserver | null = null;
let onLeave: (() => void) | null = null;
let lastNarrow = false;
let mounted = false;
let buildVersion = 0;

const destroyPlot = () => {
  buildVersion++;
  if (plot && onLeave) {
    plot.over.removeEventListener("mouseleave", onLeave);
  }
  if (plot) livePlots.delete(plot);
  resizeObserver?.disconnect();
  resizeObserver = null;
  onLeave = null;
  plot?.destroy();
  plot = null;
};

const plotData = (): AlignedData => [props.timestamps, ...props.series.map((s) => s.values)];

const buildPlot = async () => {
  destroyPlot();
  if (!mounted || props.timestamps.length === 0) return;
  const version = buildVersion;
  await nextTick();
  if (version !== buildVersion || !mounted || props.timestamps.length === 0) return;
  const el = rootRef.value;
  if (!el) return;

  const width = el.clientWidth || 640;
  const narrow = width < NARROW_PX;
  lastNarrow = narrow;

  const xs = props.timestamps;
  const data = plotData();
  const axisSeries = props.sharedYAxis ? props.series.slice(0, 1) : props.series;
  const dualY = axisSeries.length >= 2;
  const yAxisSize = narrow ? narrowYAxisSize : 56;
  const height = narrow ? 210 : 240;

  const yAxes = axisSeries.map((s, i) => {
    const scale = `y${i}`;
    const onRight = dualY && i === 0;
    return {
      scale,
      side: onRight ? 1 : 3,
      stroke: s.color.hex,
      grid: {
        show: i === 0,
        stroke: rgba(COLORS.navy, 0.1),
        width: 1,
      },
      ticks: { stroke: rgba(s.color, 0.45) },
      size: yAxisSize,
      ...(narrow ? { font: NARROW_AXIS_FONT } : {}),
      label: narrow ? undefined : props.unit,
      labelSize: narrow ? 0 : 18,
      incrs: props.integerYAxis ? INTEGER_INCREMENTS : undefined,
      values: (_u: uPlot, splits: number[]) =>
        splits.map((v) =>
          props.integerYAxis
            ? v.toLocaleString(intlLocale.value, { maximumFractionDigits: 0 })
            : formatLocalizedNumber(v, narrow),
        ),
    };
  });

  const opts: Options = {
    width,
    height,
    title: narrow && props.unit ? `${props.title} (${props.unit})` : props.title,
    cursor: {
      show: true,
      sync: {
        key: "evcc-radar",
        filters: {
          pub: (type, _client, x) => !isCursorHideSync(type, x),
          sub: (type, _client, x) => !isCursorHideSync(type, x),
        },
      },
    },
    scales: {
      x: { time: true },
      ...Object.fromEntries(axisSeries.map((_, i) => [`y${i}`, {}])),
    },
    axes: [
      {
        stroke: COLORS.navy.hex,
        grid: { stroke: rgba(COLORS.navy, 0.1), width: 1 },
        ticks: { stroke: rgba(COLORS.navy, 0.2) },
        space: narrow ? 60 : 72,
        size: 48,
        values: (u, splits, _axisIdx, _foundSpace, foundIncr) =>
          formatAxisTimes(splits, foundIncr, timeSpanSec(u.data[0])),
      },
      ...yAxes,
    ],
    series: [
      {
        value: (u, raw) => (raw == null ? "—" : formatLegendTime(raw, timeSpanSec(u.data[0]), props.dateOnly)),
      },
      ...props.series.map((s, i) => ({
        label: s.label,
        scale: `y${props.sharedYAxis ? 0 : i}`,
        stroke: s.color.hex,
        width: 2.25,
        fill: rgba(s.color, i === 0 ? 0.16 : 0.1),
        points: { show: props.showPoints !== false && props.timestamps.length < 80, size: 5, fill: s.color.hex },
        value: (_u: uPlot, raw: number | null) => formatLocalizedNumber(raw),
      })),
    ],
    legend: { show: true, live: true },
    hooks: {
      ready: [cursorAtLatest],
      setData: [cursorAtLatest],
    },
  };

  plot = new uPlot(opts, data, el);
  livePlots.add(plot);

  // After uPlot hides the local cursor, restamp every chart onto the latest sample.
  onLeave = () => {
    setTimeout(snapAllToLatest, 0);
  };
  plot.over.addEventListener("mouseleave", onLeave);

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
    snapAllToLatest();
  });
  resizeObserver.observe(el);
};

onMounted(() => {
  mounted = true;
  void buildPlot();
});

watch(
  () =>
    [
      props.title,
      props.unit,
      props.sharedYAxis,
      props.integerYAxis,
      props.showPoints !== false && props.timestamps.length < 80,
      locale.value,
    ] as const,
  () => {
    void buildPlot();
  },
);

watch(
  () => [props.timestamps, props.series] as const,
  () => {
    if (props.timestamps.length === 0) {
      destroyPlot();
    } else if (plot) {
      plot.setData(plotData());
    } else {
      void buildPlot();
    }
  },
  { deep: true },
);

onBeforeUnmount(() => {
  mounted = false;
  destroyPlot();
});
</script>
