---
applyTo: "**"
---

# Project rules: Folio Pro Angular app

Repository-specific rules. The shared rules in the other `.github/instructions/` files (managed by
dev-standards) also apply; where this file is more specific, it wins. Edit this file here.

## Backends

- `folio-portfolio-api` (8081): monthly portfolio entries, stock holdings, watchlists, favorites, CSV import,
  column preferences. URLs
  come from `environment.apiBaseUrl`.
- `folio-market-feed-svc` (8082): FMP (US) and Tapetide/Upstox (India) market data, US symbol search and digests under the relative
  `/api/fmp`, `/api/india`, `/api/us` and `/api/digest` paths served by the dev proxy (`proxy.conf.json`). `SectorsService` calls
  `/api/sectors` and `/api/stocks` at `environment.marketFeedBaseUrl`; its Swagger link uses
  `environment.marketFeedDocsBaseUrl`.
- There is no authentication; the user ID is `environment.currentUserId` (1).
- India page: fundamentals from Tapetide (`/api/india/tapetide/profile`), prices from Upstox
  (`/api/india/upstox/quotes`, `UpstoxQuotesService`) or Tapetide, whichever is newer
  (`withNewestIndiaPrice`). `/api/india/tapetide/status` reports when the backend has paused Tapetide.
- Dashboard: US and India amounts are never converted or added together. Stock holdings are valued in the browser
  (`holding-calculations.ts`) and stay out of the monthly net worth.
- The dashboard and the US and India watchlist pages use real backend data. All other screens use mock data from
  `core/services/wealth.service.ts`.

## Containers

- `Dockerfile` builds with `--configuration production,container` (`environment.container.ts`: `apiBaseUrl` and `marketFeedBaseUrl` are `''`)
  and serves the app with nginx. `docker/nginx.conf.template` does the dev proxy's job: `/api/v1/*` and the Swagger
  paths go to folio-portfolio-api, every other `/api/*` path to folio-market-feed-svc.
- A new backend path outside those prefixes must be added to both `proxy.conf.json` and
  `docker/nginx.conf.template`. A new environment field must be added to both environment files.
- `compose.yaml` includes the backends' own compose files; `scripts/deploy-local-k8s.sh` calls their own
  `scripts/deploy-local-k8s.sh`. Backend container settings belong in the backend repositories.
- `scripts/folio-pro.sh <start|stop> <k8s|docker>` is the one-click entry point behind the `.run/` IntelliJ
  configurations. It runs under macOS `/bin/bash` 3.2 from an IDE: no bash 4 features, and set `PATH` itself.
- `.github/workflows/ci-cd.yml` builds, type-checks and builds the image on every push and pull request, publishes
  it to GHCR from `main`, and deploys to Docker Desktop Kubernetes through the self-hosted runner labelled
  `folio-dev` when the repository variable `KUBE_DEPLOY_ENABLED` is `true`. The backends have the same pipeline;
  keep the three alike. The deploy job must never run for pull requests (the repositories are public).
- `k8s/logging/` is the dev log viewer (Loki, Alloy, Grafana on http://localhost:3000), deployed by
  `scripts/deploy-local-logging.sh` from `start k8s`, not by the pipeline. It selects pods by their `app` label and
  reads the level and multiline stack traces from the log format (`alloy.yaml`): change it with a backend or nginx
  log format. Grafana is published to the local network, so keep its login on. The password comes from the ignored `.env`
  (`GRAFANA_ADMIN_PASSWORD`, local default `admin`).
- After changing container files, check `docker compose config` and, when Docker is available,
  `docker compose up --build -d` and http://localhost:8080.

## Components

- Reuse `ShellComponent` for product pages.
- `main.ts` enables `provideZoneChangeDetection`. Components that update plain fields
  asynchronously set `changeDetection: ChangeDetectionStrategy.Eager`, as `AppComponent`,
  `AdminComponent` and `WatchlistsComponent` do.
- Existing components use inline templates and styles, `@Input()` decorators, `*ngIf`/`*ngFor` and
  constructor injection. Keep that style in existing files.

## Models and watchlist tables

- Typed models live in `core/models/wealth.models.ts`.
- A new watchlist table column needs a `WatchlistMetricKey`, an entry in `availableColumns` and a
  `getColumnValue` case.

## Tests and verification

- `npm test` does not work yet (no spec files). Verify with `npx ng build` and the strict `tsc`
  check.
- For watchlist changes, load `/watchlists/us` and `/watchlists/india` with all three services
  running.

## Documentation

When behavior, routes, services or setup change, update `README.md`; for architecture or data-flow
changes also update `docs/architecture.md` (section "What is built today" and the decision log).
