<template>
  <section class="chart patterns-heatmap">
    <h2>Charge power by weekday</h2>
    <p class="patterns-subtitle">Average MW · Hours in timezone {{ timezone }}</p>

    <template v-if="!hasData">
      <p class="empty">No pattern data yet — polling every 60s.</p>
    </template>

    <template v-else>
      <div class="heatmap-scroll">
        <div class="heatmap" role="img" :aria-label="ariaLabel" @mouseleave="clearHover">
          <div class="heatmap-corner" aria-hidden="true" />
          <div v-for="hour in HOURS" :key="`h-${hour}`" class="heatmap-hour" aria-hidden="true">
            {{ hour % 3 === 0 ? hour : "" }}
          </div>

          <template v-for="weekday in WEEKDAYS" :key="weekday.index">
            <div class="heatmap-day" aria-hidden="true">{{ weekday.label }}</div>
            <button
              v-for="cell in rowCells(weekday.index)"
              :key="`${cell.weekday}-${cell.hour}`"
              type="button"
              class="heatmap-cell"
              :class="{ empty: cell.sampleCount === 0, hovered: isHovered(cell) }"
              :style="cellStyle(cell)"
              :aria-label="cellTitle(cell)"
              @pointerenter="showHover($event, cell)"
              @pointermove="moveHover($event)"
              @focus="showHoverFromFocus($event, cell)"
              @blur="clearHover"
            />
          </template>
        </div>
      </div>

      <div class="heatmap-legend" aria-hidden="true">
        <span>{{ formatMw(minPower) }}</span>
        <div class="heatmap-legend-bar" />
        <span>{{ formatMw(maxPower) }} MW</span>
      </div>

      <Teleport to="body">
        <div
          v-if="hover"
          class="heatmap-tooltip"
          role="tooltip"
          :style="{ left: `${hover.x}px`, top: `${hover.y}px` }"
        >
          <strong>{{ hover.heading }}</strong>
          <span>{{ hover.detail }}</span>
        </div>
      </Teleport>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { PatternCell } from "../../src/shared/types";
import { kwToMw } from "../../src/shared/units";
import { COLORS, rgba } from "./colors";

type HeatmapHover = {
  weekday: number;
  hour: number;
  x: number;
  y: number;
  heading: string;
  detail: string;
};

const WEEKDAYS = [
  { index: 0, label: "Mon" },
  { index: 1, label: "Tue" },
  { index: 2, label: "Wed" },
  { index: 3, label: "Thu" },
  { index: 4, label: "Fri" },
  { index: 5, label: "Sat" },
  { index: 6, label: "Sun" },
] as const;

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const WEEKDAY_NAMES = WEEKDAYS.map((d) => d.label);

const props = defineProps<{
  cells: PatternCell[];
  timezone: string;
}>();

const hover = ref<HeatmapHover | null>(null);

const cellMap = computed(() => {
  const map = new Map<string, PatternCell>();
  for (const cell of props.cells) {
    map.set(`${cell.weekday}:${cell.hour}`, cell);
  }
  return map;
});

const rowCells = (weekday: number): PatternCell[] =>
  HOURS.map(
    (hour) =>
      cellMap.value.get(`${weekday}:${hour}`) ?? {
        weekday,
        hour,
        sampleCount: 0,
        avgChargePower: null,
        avgGreenPower: null,
      },
  );

const filledPowers = computed(() =>
  props.cells.filter((c) => c.avgChargePower != null).map((c) => kwToMw(c.avgChargePower!)),
);

const hasData = computed(() => filledPowers.value.length > 0);

const minPower = computed(() => (hasData.value ? Math.min(...filledPowers.value) : 0));
const maxPower = computed(() => (hasData.value ? Math.max(...filledPowers.value) : 0));

const ariaLabel = computed(
  () =>
    `Heatmap of average charge power by weekday and hour in ${props.timezone}. Range ${formatMw(minPower.value)} to ${formatMw(maxPower.value)} MW.`,
);

const formatMw = (value: number | null | undefined): string => {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: 1 });
};

const cellHeading = (cell: PatternCell): string => {
  const day = WEEKDAY_NAMES[cell.weekday] ?? `Day ${cell.weekday}`;
  return `${day} ${String(cell.hour).padStart(2, "0")}:00`;
};

const cellDetail = (cell: PatternCell): string => {
  if (cell.sampleCount === 0 || cell.avgChargePower == null) return "No data";
  const green =
    cell.avgGreenPower != null ? ` · Green ${formatMw(kwToMw(cell.avgGreenPower))} MW` : "";
  return `Charge ${formatMw(kwToMw(cell.avgChargePower))} MW${green}`;
};

const cellTitle = (cell: PatternCell): string => `${cellHeading(cell)} — ${cellDetail(cell)}`;

const tooltipPosition = (clientX: number, clientY: number): { x: number; y: number } => ({
  x: Math.min(clientX + 14, window.innerWidth - 220),
  y: Math.min(clientY + 16, window.innerHeight - 72),
});

const showHover = (event: PointerEvent, cell: PatternCell) => {
  const pos = tooltipPosition(event.clientX, event.clientY);
  hover.value = {
    weekday: cell.weekday,
    hour: cell.hour,
    x: pos.x,
    y: pos.y,
    heading: cellHeading(cell),
    detail: cellDetail(cell),
  };
};

const showHoverFromFocus = (event: FocusEvent, cell: PatternCell) => {
  const target = event.currentTarget;
  if (!(target instanceof HTMLElement)) return;
  const rect = target.getBoundingClientRect();
  const pos = tooltipPosition(rect.left + rect.width / 2, rect.top);
  hover.value = {
    weekday: cell.weekday,
    hour: cell.hour,
    x: pos.x,
    y: pos.y,
    heading: cellHeading(cell),
    detail: cellDetail(cell),
  };
};

const moveHover = (event: PointerEvent) => {
  if (!hover.value) return;
  const pos = tooltipPosition(event.clientX, event.clientY);
  hover.value = { ...hover.value, x: pos.x, y: pos.y };
};

const clearHover = () => {
  hover.value = null;
};

const isHovered = (cell: PatternCell): boolean =>
  hover.value?.weekday === cell.weekday && hover.value.hour === cell.hour;

const cellStyle = (cell: PatternCell): Record<string, string> => {
  if (cell.sampleCount === 0 || cell.avgChargePower == null) {
    return { background: rgba(COLORS.navy, 0.06) };
  }
  const mw = kwToMw(cell.avgChargePower);
  const span = maxPower.value - minPower.value;
  const t = span <= 0 ? 1 : (mw - minPower.value) / span;
  const alpha = 0.22 + t * 0.78;
  return { background: rgba(COLORS.green, alpha) };
};
</script>
