import { version } from "../../package.json";

const range = {
  name: "range",
  in: "path",
  required: true,
  description: "Time range: 1h, 24h, 7d, 30d, 1y, or all. Unrecognized values fall back to 24h.",
  schema: { type: "string", example: "24h" },
};

const powerAggregation = {
  name: "powerAggregation",
  in: "path",
  required: true,
  description: "Daily client, instance, charge power, and green power aggregation for 1y and all.",
  schema: { type: "string", enum: ["min", "max", "average", "median"] },
};

const response = (schema: string, description: string) => ({
  description,
  content: { "application/json": { schema: { $ref: `#/components/schemas/${schema}` } } },
});

const nullableNumber = { type: ["number", "null"] };
const weekday = { type: "integer", minimum: 0, maximum: 6, description: "Monday is 0, Sunday is 6." };
const hour = { type: "integer", minimum: 0, maximum: 23 };

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "EVCC Radar API",
    version,
    description: "Archive of EVCC analytics data.",
  },
  paths: {
    "/api/latest": {
      get: {
        summary: "Get the latest sample",
        responses: { "200": response("LatestResponse", "Latest sample and total sample count.") },
      },
    },
    "/api/history/{range}": {
      get: {
        summary: "Get sample history",
        description: "Returns samples in chronological order, aggregated when the range contains many samples.",
        parameters: [range],
        responses: { "200": response("HistoryResponse", "Sample history for the selected range.") },
      },
    },
    "/api/history/{range}/{powerAggregation}": {
      get: {
        summary: "Get sample history with daily aggregation",
        description:
          "Returns sample history. The aggregation applies to daily client counts, instance counts, charge power, and green power for 1y and all.",
        parameters: [range, powerAggregation],
        responses: { "200": response("HistoryResponse", "Sample history for the selected range.") },
      },
    },
    "/api/patterns/{range}": {
      get: {
        summary: "Get charging patterns",
        description: "Weekday and hour averages and insights in Europe/Berlin time.",
        parameters: [range],
        responses: { "200": response("PatternsResponse", "Charging patterns for the selected range.") },
      },
    },
    "/api/health": {
      get: {
        summary: "Check server health",
        responses: { "200": response("HealthResponse", "The server is responding.") },
      },
    },
  },
  components: {
    schemas: {
      HistoryRange: { type: "string", enum: ["1h", "24h", "7d", "30d", "1y", "all"] },
      Sample: {
        type: "object",
        required: [
          "timestamp",
          "totalClients",
          "activeClients",
          "totalInstances",
          "activeInstances",
          "chargePower",
          "greenPower",
          "maxChargePower",
          "maxGreenPower",
          "chargeEnergy",
          "greenEnergy",
        ],
        properties: {
          timestamp: { type: "integer", description: "Unix timestamp in seconds." },
          totalClients: { type: "integer" },
          activeClients: { type: "integer" },
          totalInstances: { type: "integer" },
          activeInstances: { type: "integer" },
          chargePower: { type: "number", description: "Charging power in kW." },
          greenPower: { type: "number", description: "Green charging power in kW." },
          maxChargePower: { type: "number", description: "Maximum charging power in kW." },
          maxGreenPower: { type: "number", description: "Maximum green charging power in kW." },
          chargeEnergy: { type: "number", description: "Charging energy in kWh." },
          greenEnergy: { type: "number", description: "Green charging energy in kWh." },
        },
      },
      LatestResponse: {
        type: "object",
        required: ["sample", "totalSamples", "totalSamplesFormatted"],
        properties: {
          sample: { anyOf: [{ $ref: "#/components/schemas/Sample" }, { type: "null" }] },
          totalSamples: { type: "integer" },
          totalSamplesFormatted: { type: "string", description: "Sample count formatted using the en-US locale." },
        },
      },
      HistoryResponse: {
        type: "object",
        required: ["range", "samples"],
        properties: {
          range: { $ref: "#/components/schemas/HistoryRange" },
          samples: { type: "array", items: { $ref: "#/components/schemas/Sample" } },
        },
      },
      PatternCell: {
        type: "object",
        required: ["weekday", "hour", "sampleCount", "avgChargePower", "avgGreenPower"],
        properties: {
          weekday,
          hour,
          sampleCount: { type: "integer" },
          avgChargePower: { ...nullableNumber, description: "Average charging power in kW, or null without samples." },
          avgGreenPower: { ...nullableNumber, description: "Average green power in kW, or null without samples." },
        },
      },
      PatternHour: {
        type: "object",
        required: ["hour", "sampleCount", "avgChargePower", "avgGreenPower"],
        properties: {
          hour,
          sampleCount: { type: "integer" },
          avgChargePower: { ...nullableNumber, description: "Average charging power in kW, or null without samples." },
          avgGreenPower: { ...nullableNumber, description: "Average green power in kW, or null without samples." },
        },
      },
      PatternSlot: {
        type: "object",
        required: ["weekday", "hour"],
        properties: { weekday, hour },
      },
      PatternsResponse: {
        type: "object",
        required: ["range", "timezone", "cells", "hours", "insights"],
        properties: {
          range: { $ref: "#/components/schemas/HistoryRange" },
          timezone: { type: "string", const: "Europe/Berlin" },
          cells: { type: "array", items: { $ref: "#/components/schemas/PatternCell" } },
          hours: { type: "array", items: { $ref: "#/components/schemas/PatternHour" } },
          insights: {
            type: "object",
            required: ["peakCell", "quietCell", "avgGreenShare"],
            properties: {
              peakCell: { anyOf: [{ $ref: "#/components/schemas/PatternSlot" }, { type: "null" }] },
              quietCell: { anyOf: [{ $ref: "#/components/schemas/PatternSlot" }, { type: "null" }] },
              avgGreenShare: {
                ...nullableNumber,
                description: "Average greenPower / chargePower for samples with positive charge power, or null.",
              },
            },
          },
        },
      },
      HealthResponse: {
        type: "object",
        required: ["ok"],
        properties: { ok: { type: "boolean", const: true } },
      },
    },
  },
};
