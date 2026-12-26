# Documentation index

Open the one file that answers your question; do not read the whole README.

| Question | File |
|---|---|
| What are the URLs and commands to start, stop or deploy? | `README.md` (Quick start table) |
| Where is the code for screen X, or which endpoint does it call? | `docs/code-map.md` |
| What exactly does a backend endpoint accept and return? | `../folio-portfolio-api/docs/api-reference.md` (8081), `../folio-market-feed-svc/docs/api-reference.md` (8082); generated from the code |
| What does screen X do, and where does its data come from? | `docs/screens.md` |
| What does a folder in `src/` hold? | `docs/project-structure.md` |
| How do I run it locally, in Docker or in Kubernetes, or how does CI/CD deploy? | `docs/running-and-deploy.md` |
| A request returned no data. Where are the logs? | `docs/logs.md` |
| Is something slow or failing? Which dashboards are there? | `docs/monitoring.md` |
| I am new: what are the parts, technologies, main flows, data owners and weak points? | `docs/architecture.md` (Mermaid diagrams) |
| Why is it built this way, and what was decided? | `docs/architecture-decisions.md` |
| What rules must code follow? | `.github/instructions/*.instructions.md` and `.github/skills/*/SKILL.md` |
| What is known to be missing? | `README.md` (Known gaps) |
| What does the product say about itself (sign in page, About, store listings), and what may it claim? | `docs/brand-and-content.md` |
| How do the web app, the three backends, tokens, retries, jobs and databases fit together (diagrams)? | `public/architecture/index.html` (Admin > **Architecture**, `/admin/architecture`) |
| Which colour, radius, type or spacing token do I use? | `docs/design-system.md` |
| What are the service level objectives and where are they measured (Admin > Metrics, Grafana SLO dashboard)? | `docs/slos.md` |
| Which endpoint of the three backends does what, and is it called by the web app or the iOS app (to decide what to keep)? | `docs/endpoint-usage.md` (generated; Admin > **Endpoints**, `/admin/endpoints`) |
| What is still to do on the web app (features, decisions, security, quality)? | `docs/long-term-todo.md` |

## Keeping them current

A change that touches a route, screen, service, endpoint, setup step or deploy step updates its file in the same
commit:

| Change | Update |
|---|---|
| Route, screen, page parts | `docs/code-map.md`, `docs/screens.md` |
| Service or endpoint | `docs/code-map.md`, `proxy.conf.json` and `docker/nginx.conf.template` if it is on 8082 |
| New folder or shared helper | `docs/project-structure.md`, `docs/code-map.md` (Shared code) |
| Commands, URLs, ports | `README.md` Quick start, `docs/running-and-deploy.md` |
| Metric, dashboard or scrape target | `docs/monitoring.md`, `k8s/logging/` |
| Design decision | `docs/architecture-decisions.md` (a new row at the end) |
| Service, technology, main flow or data owner | `docs/architecture.md` |
| Any feature, flow, token rule, retry, job, database or deploy change | `public/architecture/index.html` (and set its "Last reviewed" date) |
| Any backend endpoint added, removed, or called or no longer called by the web app | `src/app/core/admin/api-coverage.ts` |

`npm run docs:check` (also run by the pipeline) fails when a route or service is missing from `docs/code-map.md`, when a
docs link is broken, and, on a pull request, when a route or service changed without `docs/code-map.md`.
