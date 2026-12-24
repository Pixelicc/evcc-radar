import { Hono, type Context } from "hono";
import { serveStatic } from "@hono/bun";
import { Scalar } from "@scalar/hono-api-reference";
import { join } from "node:path";
import type { HistoryRange, PowerAggregation } from "../shared/types";
import { closeDb, getAllSamples, getHistory, getLatest, getPatterns, getTotalSamples } from "./db";
import { logger } from "./logger";
import { openapi } from "./openapi";
import { startPoller } from "./poller";

const PORT = Number(process.env.PORT ?? 3000);
const RANGES = new Set<HistoryRange>(["1h", "24h", "7d", "30d", "1y", "all"]);
const POWER_AGGREGATIONS = new Set<PowerAggregation>(["min", "max", "average", "median"]);

const app = new Hono();

app.get("/api/latest", (c) => {
  const totalSamples = getTotalSamples();
  c.header("Cache-Control", "public, max-age=30");
  return c.json({
    sample: getLatest(),
    totalSamples,
    totalSamplesFormatted: totalSamples.toLocaleString("en-US"),
  });
});

const historyHandler = (c: Context) => {
  const raw = c.req.param("range") as HistoryRange;
  const range: HistoryRange = RANGES.has(raw) ? raw : "24h";
  const rawPowerAggregation = c.req.param("powerAggregation");
  if (rawPowerAggregation !== undefined && !POWER_AGGREGATIONS.has(rawPowerAggregation as PowerAggregation)) {
    return c.json({ error: "Invalid powerAggregation; expected min, max, average, or median." }, 400);
  }
  const powerAggregation = (rawPowerAggregation as PowerAggregation | undefined) ?? "max";
  const samples = getHistory(range, powerAggregation);
  c.header("Cache-Control", "public, max-age=30");
  return c.json({ range, samples });
};

app.get("/api/history/:range", historyHandler);
app.get("/api/history/:range/:powerAggregation", historyHandler);

app.get("/api/patterns/:range", (c) => {
  const raw = c.req.param("range") as HistoryRange;
  const range: HistoryRange = RANGES.has(raw) ? raw : "24h";
  c.header("Cache-Control", "public, max-age=300");
  return c.json(getPatterns(range));
});

app.get("/api/export", (c) => {
  const token = process.env.EVCC_RADAR_API_TOKEN;
  if (!token) return c.json({ error: "Data Export is not configured." }, 503);

  const providedToken = /^Bearer ([^\s]+)$/i.exec(c.req.header("Authorization") ?? "")?.[1];
  if (!providedToken || providedToken !== token) return c.json({ error: "Unauthorized." }, 401);

  c.header("Cache-Control", "private, no-store");
  c.header("Content-Disposition", 'attachment; filename="samples.json"');
  return c.json(getAllSamples());
});

app.get("/api/health", (c) => c.json({ ok: true }));

app.get("/api/openapi.json", (c) => {
  c.header("Cache-Control", "public, max-age=3600");
  return c.json(openapi);
});
app.get(
  "/api",
  (c, next) => {
    c.header("Cache-Control", "public, max-age=3600");
    return next();
  },
  Scalar({
    url: "/api/openapi.json",
    pageTitle: "EVCC API Reference",
    agent: { disabled: true },
    showDeveloperTools: "never",
  }),
);

const distDir = join(import.meta.dir, "../frontend/dist");
app.get("/robots.txt", (c) => c.notFound()); // Cloudflare overwrites this anyways.
app.use(
  "/*",
  serveStatic({
    root: distDir,
    onFound: (_path, c) => {
      if (c.req.path.startsWith("/assets/")) {
        c.header("Cache-Control", "public, max-age=31536000, immutable");
      } else if (c.req.path === "/" || c.req.path === "/index.html") {
        c.header("Cache-Control", "public, max-age=900");
      }
    },
  }),
);
app.get("/", serveStatic({ path: join(distDir, "index.html") }));
app.get("*", (c) => c.redirect("/"));

startPoller();

const server = Bun.serve({
  port: PORT,
  fetch: app.fetch,
});

logger.info("Server", `Listening on http://localhost:${server.port}`);

process.on("SIGINT", () => {
  closeDb();
  process.exit(0);
});
process.on("SIGTERM", () => {
  closeDb();
  process.exit(0);
});
