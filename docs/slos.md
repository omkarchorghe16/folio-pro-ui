# Service level objectives (SLOs)

Internal objectives for the three backends, measured from Prometheus and shown on the Grafana dashboard **Folio Pro SLOs and SLIs**
(`k8s/logging/folio-slo-dashboard.json`, uid `folio-slo`, http://localhost:3000/d/folio-slo) and explained on **Admin > Metrics**
(`/admin/metrics`, admin only; the list is `src/app/core/admin/slo-items.ts`). The dashboard is deployed with the log viewer
(`bash scripts/deploy-local-logging.sh`, which loads every `k8s/logging/*-dashboard.json`).

There is **no SLA**: an SLA is a promise to someone with a consequence if missed, and this stack runs on one Mac. Write one only when a hosted
production environment exists.

## Measured now

Source: each backend's `http_server_requests_seconds` histogram (buckets 100 ms to 10 s, set under `management.metrics.distribution.slo`) and
folio-market-feed-svc's `http_client_requests_seconds` for its provider calls. Calls to `/actuator/*` are left out. Prometheus keeps 30 days.

| Indicator | Definition | Objective |
|---|---|---|
| Availability | 1 minus the share of requests ending in a 5xx | 99.5% |
| Error budget left | 1 minus (failure share / 0.005) | above 0% |
| Burn rate | failure share of the last 1 h and 6 h / 0.005 | below 1; above 14 needs action |
| Latency, fast | share of requests under 500 ms | 95% |
| Latency, slow | share of requests under 2.5 s | 99% |
| Provider calls | share of outgoing provider calls (Finnhub, FMP, Tapetide, Upstox, Gemini, Groq) not failing; a 429 counts as failing | 90% |
| Running | Prometheus scraped the backend | always |

## Not measured yet

AI analysis completion (95% within 3 minutes) and the Gemini to Groq fallback rate, scheduled job and sync freshness, price freshness during
market hours, and the web Core Web Vitals. They need metrics the code does not record yet; see "Improvement programme" in
`docs/long-term-todo.md` (business metrics, web vitals).

## Changing a target

Change the number in `k8s/logging/folio-slo-dashboard.json` (the panel thresholds and its description), in `slo-items.ts` and in this file, then redeploy the log viewer.
Keep `panel` in `slo-items.ts` equal to the panel ids in the dashboard JSON.
