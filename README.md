# EVCC Radar

[![Datapoints](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fevcc-radar.pixelic.dev%2Fapi%2Flatest&query=%24.totalSamplesFormatted&label=Datapoints&color=0fdd41)](https://evcc-radar.pixelic.dev/)

Independent dashboard that polls the public [EVCC](https://evcc.io) totals API and charts clients, instances, power, and energy over time.

Not affiliated with or endorsed by EVCC.

## Stack

- **Bun** + **Hono** API and SQLite (Drizzle)
- **Vue 3** + **uPlot**
- Polls `https://api.evcc.io/v1/total` every 60 seconds

## API

| Endpoint | Description |
| --- | --- |
| `GET /api/latest` | Latest sample and `totalSamples` |
| `GET /api/history/:range` | History for `1h`, `24h`, `7d`, `30d`, `1y`, or `all` |
| `GET /api/patterns/:range` | Weekday×hour heatmap cells, typical-day hour averages, and insights (Europe/Berlin). Dashboard always uses `all` |