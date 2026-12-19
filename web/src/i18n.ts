import { computed, ref } from "vue";

export type Locale = "en" | "de";

const STORAGE_KEY = "evcc-radar-locale";

const MESSAGES = {
  en: {
    updated: "Updated {time}",
    waitingFirstSample: "waiting for first sample",
    viewsAria: "Views",
    timeRangeAria: "Time range",
    languageAria: "Language",
    overview: "Overview",
    patterns: "Patterns",
    range1h: "1h",
    range24h: "24h",
    range7d: "7d",
    range30d: "30d",
    range1y: "1y",
    rangeAll: "all",
    powerAggregation: "Power Aggregation",
    aggregationMin: "Minimum",
    aggregationMax: "Maximum",
    aggregationAverage: "Average",
    aggregationMedian: "Median",
    clients: "Clients",
    instances: "Instances",
    power: "Power",
    peakPower: "Peak power",
    energy: "Energy",
    totalClients: "Total clients",
    activeClients: "Active clients",
    totalInstances: "Total instances",
    activeInstances: "Active instances",
    chargePower: "Charge power",
    greenPower: "Green power",
    peakChargePower: "Peak charge power",
    peakGreenPower: "Peak green power",
    chargeEnergy: "Charge energy",
    greenEnergy: "Green energy",
    supportEvcc: "Support EVCC",
    apiDocs: "API-Docs",
    datapoints: "Collected {n} Datapoints",
    apiRequestFailed: "API request failed",
    failedToLoad: "Failed to load",
    disclaimerLabel: "Disclaimer:",
    disclaimerBefore: "EVCC - Radar is an independent project and is ",
    disclaimerEmphasis: "not affiliated with or endorsed by ",
    disclaimerAfter: ".",
    noSamples: "No samples yet — polling every 60s.",
    chargingPatterns: "Charging patterns",
    patternsSubtitle: "Typical load shape from all gathered samples · Timezone: {tz}",
    peak: "Peak",
    quiet: "Quiet",
    greenShare: "Green share",
    noPatternData: "No pattern data yet — polling every 60s.",
    typicalDay: "Typical day (Timezone: {tz})",
    dayFallback: "Day {n}",
    chargePowerByWeekday: "Charge power by weekday",
    heatmapSubtitle: "Average MW · Timezone: {tz}",
    heatmapAria: "Heatmap of average charge power by weekday and hour in {tz}. Range {min} to {max} MW.",
    noData: "No data",
    chargeMw: "Charge {value} MW",
    greenMw: " · Green {value} MW",
    avgChargePower: "Avg charge power",
    avgGreenPower: "Avg green power",
    hour: "Hour",
    solar: "Solar",
    batteries: "Batteries",
    grid: "Grid",
    serverPower: "View Server Power Mix",
    serverPowerUnavailable: "Server power mix unavailable.",
    powerBreakdown: "Server power source breakdown",
  },
  de: {
    updated: "Aktualisiert {time}",
    waitingFirstSample: "warte auf ersten Messwert",
    viewsAria: "Ansichten",
    timeRangeAria: "Zeitraum",
    languageAria: "Sprache",
    overview: "Übersicht",
    patterns: "Muster",
    range1h: "1 Std.",
    range24h: "24 Std.",
    range7d: "7 T.",
    range30d: "30 T.",
    range1y: "1 J.",
    rangeAll: "Gesamt",
    powerAggregation: "Leistungsaggregation",
    aggregationMin: "Minimum",
    aggregationMax: "Maximum",
    aggregationAverage: "Durchschnitt",
    aggregationMedian: "Median",
    clients: "Clients",
    instances: "Instanzen",
    power: "Leistung",
    peakPower: "Spitzenleistung",
    energy: "Energie",
    totalClients: "Clients gesamt",
    activeClients: "Aktive Clients",
    totalInstances: "Instanzen gesamt",
    activeInstances: "Aktive Instanzen",
    chargePower: "Ladeleistung",
    greenPower: "Grüne Leistung",
    peakChargePower: "Max. Ladeleistung",
    peakGreenPower: "Max. grüne Leistung",
    chargeEnergy: "Ladeenergie",
    greenEnergy: "Grüne Energie",
    supportEvcc: "EVCC unterstützen",
    apiDocs: "API-Dokumentation",
    datapoints: "{n} Datenpunkte erfasst",
    apiRequestFailed: "API-Anfrage fehlgeschlagen",
    failedToLoad: "Laden fehlgeschlagen",
    disclaimerLabel: "Hinweis:",
    disclaimerBefore: "EVCC - Radar ist ein unabhängiges Projekt und ",
    disclaimerEmphasis: "steht in keiner Verbindung zu und wird nicht unterstützt von ",
    disclaimerAfter: ".",
    noSamples: "Noch keine Messwerte — Abfrage alle 60s.",
    chargingPatterns: "Lademuster",
    patternsSubtitle: "Typischer Lastverlauf aus allen erfassten Messwerten · Zeitzone: {tz}",
    peak: "Spitze",
    quiet: "Ruhe",
    greenShare: "Grünanteil",
    noPatternData: "Noch keine Musterdaten — Abfrage alle 60s.",
    typicalDay: "Typischer Tag (Zeitzone: {tz})",
    dayFallback: "Tag {n}",
    chargePowerByWeekday: "Ladeleistung nach Wochentag",
    heatmapSubtitle: "Durchschnitt MW · Zeitzone: {tz}",
    heatmapAria:
      "Heatmap der durchschnittlichen Ladeleistung nach Wochentag und Stunde in {tz}. Bereich {min} bis {max} MW.",
    noData: "Keine Daten",
    chargeMw: "Laden {value} MW",
    greenMw: " · Grün {value} MW",
    avgChargePower: "Ø Ladeleistung",
    avgGreenPower: "Ø grüne Leistung",
    hour: "Stunde",
    solar: "Solar",
    batteries: "Akku",
    grid: "Netz",
    serverPower: "Server-Energiemix anzeigen",
    serverPowerUnavailable: "Server-Energiemix nicht verfügbar.",
    powerBreakdown: "Energiequellen des Servers",
  },
} as const;

export type MessageKey = keyof typeof MESSAGES.en;

const detectLocale = (): Locale => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "de") return stored;
  } catch {}
  return navigator.language.toLowerCase().startsWith("de") ? "de" : "en";
};

export const locale = ref<Locale>(detectLocale());

export const intlLocale = computed(() => (locale.value === "de" ? "de-DE" : "en-GB"));

export const setLocale = (next: Locale) => {
  locale.value = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {}
  document.documentElement.lang = intlLocale.value;
};

export const t = (key: MessageKey, params?: Record<string, string | number>): string => {
  let text: string = MESSAGES[locale.value][key] ?? MESSAGES.en[key];
  if (!params) return text;
  for (const [name, value] of Object.entries(params)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
};

export const weekdayLabels = (style: "short" | "long" = "short") =>
  computed(() =>
    Array.from({ length: 7 }, (_, i) =>
      new Date(Date.UTC(1970, 0, 5 + i)).toLocaleDateString(intlLocale.value, {
        weekday: style,
        timeZone: "UTC",
      }),
    ),
  );

setLocale(locale.value);
