# Folio Pro (earlier name: WealthPilot)

Angular 22 front end for a personal wealth and market-research workspace: a dark, charcoal UI (a light theme is a Settings choice) with blue
highlights and warm-yellow accents.

Every screen uses real backend data. Sign in, registration, profile and Settings are real (folio-accounts-api, port 8083), and the portfolio service checks the token, so every person sees only their own data.
Nothing on any screen is investment advice.

## Quick start

Run commands in this folder. IntelliJ users can click ▶ beside the start command below the table, or pick the run
configuration named in the table. A new machine needs the [one-time setup](docs/running-and-deploy.md#start-everything-with-one-click) first.

| I want to | URL or command | Details |
|---|---|---|
| **Start everything** | `bash scripts/folio-pro.sh start k8s` | Database, UI, both APIs and log viewer on Kubernetes; rebuilds from your local folders. IntelliJ: **Start All (Kubernetes)** |
| **Stop everything** | `bash scripts/folio-pro.sh stop k8s` | Scales to 0, deletes nothing. A later push starts that service again. IntelliJ: **Stop All (Kubernetes)** |
| **Open the app** | http://localhost:8090 | Kubernetes |
| **Open the logs** | http://localhost:3000/d/folio-logs | Grafana: user `admin`, password `admin` ([change it](docs/logs.md)) |
| **Open the dashboards** | http://localhost:3000/d/folio-overview | Same sign-in ([what they show](docs/monitoring.md)) |
| Follow logs in a terminal | `bash scripts/folio-pro.sh logs k8s` | Add `errors` for warnings, errors and failed requests only |
| Redeploy logs and dashboards | `bash scripts/deploy-local-logging.sh` | After changing `k8s/logging/` or `.env`; the pipeline does not deploy it |
| Check what is running | `kubectl get pods -n dev` | Every pod should show `1/1 Running` |
| Portfolio API Swagger | http://localhost:8090/swagger-ui.html | |
| Market feed Swagger | http://localhost:8090/api-docs/market-feed.html | With `ng serve`: http://localhost:8082/swagger-ui.html |
| Accounts API Swagger | http://localhost:8090/api-docs/accounts.html | With `ng serve`: http://localhost:8083/swagger-ui.html |
| Start with Docker Compose | `bash scripts/folio-pro.sh start docker` | App on http://localhost:8080. IntelliJ: **Start All (Docker Compose)** |
| Stop Docker Compose | `bash scripts/folio-pro.sh stop docker` | IntelliJ: **Stop All (Docker Compose)** |
| Start only the database | `npm run db:start` | PostgreSQL `folio_pro` on `localhost:5432`. IntelliJ: **Start Local Database** |
| Develop the UI | `npm start` | http://localhost:4200; needs both APIs on 8081 and 8082 ([running locally](docs/running-and-deploy.md#running-locally)) |
| Check the UI before a push | `npx ng build`, `npm run test:coverage` and `npm run e2e` | Coverage gate and smoke tests, as in the pipeline. Backends: `mvn verify` in their folders |
| Deploy a change | push or merge to `main` | Only that repository is redeployed, in about 2–3 minutes |
| Pipeline runs | [UI](https://github.com/omkarchorghe16/folio-pro-ui/actions) · [portfolio API](https://github.com/omkarchorghe16/folio-portfolio-api/actions) · [market feed](https://github.com/omkarchorghe16/folio-market-feed-svc/actions) | [Setup and requirements](docs/running-and-deploy.md#deploy-from-github-to-docker-desktop-dev) |
| Pause automatic deploys | `gh variable set KUBE_DEPLOY_ENABLED --body false` | Per repository, run in its folder; `true` turns them on again |

```bash
bash scripts/folio-pro.sh start k8s
```

## Documentation

Each topic has its own file, so you can open only the one you need. `docs/INDEX.md` says which file answers which
question; `docs/code-map.md` lists, for every screen, its route, files, service and backend endpoint.

| Topic | File |
|---|---|
| Which file answers what | [docs/INDEX.md](docs/INDEX.md) |
| Screen → route → files → service → endpoint | [docs/code-map.md](docs/code-map.md) |
| What each screen does and its data | [docs/screens.md](docs/screens.md) |
| Folder layout | [docs/project-structure.md](docs/project-structure.md) |
| Running locally, Docker, Kubernetes, CI/CD | [docs/running-and-deploy.md](docs/running-and-deploy.md) |
| Logs and finding a request | [docs/logs.md](docs/logs.md) |
| Dashboards and metrics | [docs/monitoring.md](docs/monitoring.md) |
| What the product says about itself | [docs/brand-and-content.md](docs/brand-and-content.md) |
| What is still to do | [docs/long-term-todo.md](docs/long-term-todo.md) |
| Architecture: the system, its flows and its weak points | [docs/architecture.md](docs/architecture.md) |
| Architecture decisions | [docs/architecture-decisions.md](docs/architecture-decisions.md) |

## Build

```bash
npm run build                                  # production build into dist/
npx ng build --configuration development       # faster, unoptimized
```

```bash
npm test                                       # unit tests (Vitest, no browser or backend needed)
npm run test:coverage                          # the same plus the coverage gate (thresholds in angular.json)
npm run e2e                                    # smoke tests and click-through flows in Chromium, backends stubbed (first time: npx playwright install chromium)
npm run e2e:smoke                              # only the smoke tests and click-through flows (the CI job "Smoke tests")
npm run e2e:a11y                               # only the axe accessibility checks (the CI job "Accessibility checks", runs in parallel with the smoke job)
```

Spec files sit next to the code. The pipeline runs them on every push and pull request.

## Known gaps

- Unit tests cover the main pages and their rules; several dialogs and dashboard parts have none.
- `watchlists.component.ts` is still ~800 lines: loading lists and market data, favorites, sorting and saving.
- folio-portfolio-api checks the token and answers each person's own data, but still answers a call with no token as the admin (`ALLOW_ANONYMOUS=true`, kept for the iOS app); folio-market-feed-svc does not check tokens (it holds no personal data). Ports 8090 and 3000 are open to the local network.
- No production environment yet. The dev environment is Docker Desktop Kubernetes on one Mac (deployed by the
  self-hosted runner); there is no always-on cluster, shared database or ingress host.

## Conventions

See `.github/copilot-instructions.md` (also used by Claude Code through `CLAUDE.md`).
