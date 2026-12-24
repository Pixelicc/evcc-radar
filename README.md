# EVCC Radar

[![Datapoints](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fevcc-radar.pixelic.dev%2Fapi%2Flatest&query=%24.totalSamplesFormatted&label=Datapoints&color=0fdd41)](https://evcc-radar.pixelic.dev/)
[![Dataset downloads](https://img.shields.io/github/downloads/Pixelicc/evcc-radar/dataset-latest/total?label=Dataset%20Downloads)](https://github.com/Pixelicc/evcc-radar/releases/tag/dataset-latest)
[![Support EVCC](https://img.shields.io/badge/Support-EVCC-faf000)](https://sponsor.evcc.io/)

Independent dashboard that polls the public [EVCC](https://evcc.io) totals API and charts clients, instances, power, and energy over time.

## Stack

- **Bun** + **Hono** API and SQLite (Drizzle)
- **Vue 3** + **uPlot**
- Polls `https://api.evcc.io/v1/total` every 60 seconds

## API

Interactive documentation is available at [`/api`](https://evcc-radar.pixelic.dev/api).

| Endpoint | Description |
| --- | --- |
| `GET /api/latest` | Latest sample and `totalSamples` |
| `GET /api/history/:range` | History for `1h`, `24h`, `7d`, `30d`, `1y`, or `all` (defaults to daily maximums/peaks) |
| `GET /api/history/:range/:powerAggregation` | Long-range daily client, instance, charge power, and green power aggregation: `min`, `max`, `average`, or `median` |
| `GET /api/patterns/:range` | Weekday×hour heatmap cells, typical-day hour averages, and insights (Europe/Berlin). Dashboard always uses `all` |
| `GET /api/health` | Server Health |

Unrecognized history and patterns ranges fall back to `24h`.

## Disclaimer

EVCC Radar is an independent project and is **not affiliated with or endorsed by** [EVCC](https://evcc.io/en).
