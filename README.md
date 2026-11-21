# EVCC Radar

Independent dashboard that polls the public [EVCC](https://evcc.io) totals API and charts clients, instances, power, and energy over time.

Not affiliated with or endorsed by EVCC.

## Stack

- **Bun** + **Hono** API and SQLite (Drizzle)
- **Vue 3** + **uPlot**
- Polls `https://api.evcc.io/v1/total` every 60 seconds

## API

| Endpoint | Description |
| --- | --- |
| `GET /api/latest` | Latest sample and total sample count |
| `GET /api/history/:range` | History for `1h`, `24h`, `7d`, `30d`, `1y`, or `all` |