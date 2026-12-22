# Dashboards and monitoring

**Admin > System status** (`/admin/status`) answers "is everything up and how is it doing" without Grafana: each service's
health (`/actuator/health`), and its last five minutes from Prometheus (calls per second, server errors, 95th percentile, memory,
database connections, uptime), plus the accounts database in numbers (accounts by status, open sessions, sign-ins in 24 hours).
It is `GET /api/v1/admin/system/status` of folio-accounts-api, which reaches the other services and Prometheus through
`MONITOR_PORTFOLIO_URL`, `MONITOR_MARKET_FEED_URL` and `MONITOR_PROMETHEUS_URL` (set in its k8s deployment; blank Prometheus leaves
the performance columns empty). **Admin > Metrics** has the objectives and links into Grafana.

The Kubernetes setup has Grafana on http://localhost:3000 (sign-in as for the [logs](logs.md)).

| Dashboard | It answers |
|---|---|
| [Overview](http://localhost:3000/d/folio-overview) | Are the APIs up, how much traffic, what fails, what is slow, how often the in-memory caches answer (hit ratio), calls refused by a rate limit |
| [Data and AI providers](http://localhost:3000/d/folio-providers) | Calls, failures, 429s and latency per provider host; 24-hour counts for quotas; which providers' circuits are open (calls fail at once) and how many calls were refused or retried |
| [Resources](http://localhost:3000/d/folio-resources) | Memory, CPU, database pool, garbage collection, restarts |
| [Accounts](http://localhost:3000/d/folio-accounts) | Sign-ins, failures, registrations, password changes and the sign-in activity events of folio-accounts-api |
| [Logs](http://localhost:3000/d/folio-logs) | What happened in one request |

`bash scripts/deploy-local-logging.sh` deploys them (as does `start k8s`); the pipeline does not. All three services must
run a version that serves `/actuator/prometheus`. Prometheus keeps 30 days. Docker Compose has no dashboards.

## Where things are

- `k8s/logging/prometheus.yaml`: what is scraped (the two backends and the accounts service; the UI is watched through its nginx logs).
- `k8s/logging/*-dashboard.json`: one file per dashboard, all loaded by the deploy script. To change one, edit it in
  Grafana, export the JSON (Share, Export) into the file and redeploy; changes left only in Grafana are lost.
- Provider series are labelled by host only (`client_name`), never by URL, because URLs can hold secrets.

## Not measured yet

Scheduled jobs (digest, mutual fund sync) have no last-success metric, AI calls have no cost or fallback count, data
age is not exposed, the browser reports no errors, and there are no alerts. Add each with the next change to that
feature (`.github/instructions/observability.instructions.md`).
