# Running locally

The dashboard and watchlist pages need all three services (the Sectors page needs the UI and port 8082, and 8081 for favorites and your sector order):

| Service | Repo | Port | Start |
|---|---|---|---|
| Angular UI | this repo | 4200 | `npm install` then `npm start` |
| Portfolio and watchlists API | `../folio-portfolio-api` | 8081 | IntelliJ or `mvn spring-boot:run` |
| Market data (Finnhub, FMP, Tapetide, Upstox) | `../folio-market-feed-svc` | 8082 | IntelliJ or `mvn spring-boot:run` |
| Registration, sign in, admin lists | `../folio-accounts-api` | 8083 | IntelliJ or `mvn spring-boot:run` (needed for `/login` and `/register`) |

Both backends use the shared PostgreSQL database `folio_pro`. Start the database first (next section), then the
backends, then the UI. Open http://localhost:4200.

## Start the database

Use this after starting the laptop, or when pgAdmin or a backend reports `Connection refused` on port 5432
(macOS with Homebrew `postgresql@16`). Run it either way:

- **IntelliJ:** choose **Start Local Database** in the run configuration list and click ▶.
- **Terminal** (IntelliJ may also show a ▶ next to this command in the README editor):

```bash
npm run db:start
```

The script (`scripts/start-local-db.sh`) starts PostgreSQL if it is not running, checks that `folio_pro` can log in,
and opens pgAdmin. If the server does not start, it prints the last lines of the PostgreSQL log. It is safe to run
when the database is already running. `npm run db:start -- --no-open` leaves pgAdmin closed.

pgAdmin connection: host `localhost`, port `5432`, database `folio_pro`, user `folio_pro`.

To start PostgreSQL automatically at login, turn on **postgres** once under **System Settings → General → Login Items
& Extensions → Allow in the Background**. While it is off, macOS does not start the database after a restart.

`npm start` runs `ng serve --proxy-config proxy.conf.json`. The proxy forwards `/api/research`, `/api/market`, `/api/fmp`, `/api/us`,
`/api/digest`, `/api/india`, `/api/mutual-funds` and the other 8082 prefixes in `proxy.conf.json` to port 8082; watchlist calls go straight to `environment.apiBaseUrl`
(`http://localhost:8081`) and sector calls to `environment.marketFeedBaseUrl` (`http://localhost:8082`).

**Restart after configuration changes.** `ng serve` reads `proxy.conf.json` only at startup, Flyway
migrations in folio-portfolio-api run only at startup, and CORS changes in either backend need a
restart. A stale process is the usual cause of empty tables or a `200` response that contains the
Angular `index.html` instead of JSON.

# Running in Docker or Kubernetes

The same three services can run as containers instead of `npm start` and `mvn spring-boot:run`. The UI image
(`Dockerfile`) is the production Angular build (`--configuration production,container`, which swaps in
`src/environments/environment.container.ts`) served by nginx. nginx takes over from `proxy.conf.json`
(`docker/nginx.conf.template`), so the browser talks to one origin:

| Path | Goes to |
|---|---|
| `/api/v1/auth/*`, `/api/v1/registration*`, `/api/v1/accounts/*`, `/api/v1/admin/*` | folio-accounts-api |
| `/market-feed-docs/v3/api-docs*` (OpenAPI of the market feed; its Swagger page is the static `/api-docs/market-feed.html`) | folio-market-feed-svc |
| `/accounts-docs/v3/api-docs*` (OpenAPI of the accounts API; its page is the static `/api-docs/accounts.html`) | folio-accounts-api |
| every other `/api/v1/*`, `/swagger-ui.html`, `/swagger-ui/*`, `/v3/api-docs*` | folio-portfolio-api |
| every other `/api/*` (`/api/fmp`, `/api/india`, `/api/us`, `/api/digest`, …) | folio-market-feed-svc |
| everything else | the Angular app (`index.html` for app routes) |

nginx also compresses text answers and sends the security headers. The Content-Security-Policy allows only the app's own
origin, so a page that must load a script, picture or frame from elsewhere needs a change in the template; the browser
console names what was blocked. `CSP_FRAME_SRC` (default `http://localhost:3000`) is the Grafana address that Admin >
Metrics may show. The image build adds the hashes of the inline scripts (`docker/csp-hashes.mjs`). `ng serve` sends none of
this, so check such a change on the image.

Both setups expect the backends in sibling folders (`../folio-portfolio-api`, `../folio-market-feed-svc`, `../folio-accounts-api`) and keep
PostgreSQL on the Mac (`folio_pro` on `localhost:5432`, reached from containers as `host.docker.internal`). No
local Java, Maven or Node is needed: every image builds its own sources. Only Docker Desktop is required.

## Start everything with one click

`scripts/folio-pro.sh` starts or stops all three services. In IntelliJ, open `folio-pro-ui`, pick a run configuration
from the list at the top right and click ▶:

| Run configuration | Does | Opens |
|---|---|---|
| **Start All (Kubernetes)** | `bash scripts/folio-pro.sh start k8s` | http://localhost:8090 |
| **Stop All (Kubernetes)** | `bash scripts/folio-pro.sh stop k8s`: scales the three Deployments to 0 | — |
| **Start All (Docker Compose)** | `bash scripts/folio-pro.sh start docker` | http://localhost:8080 |
| **Stop All (Docker Compose)** | `bash scripts/folio-pro.sh stop docker`: stops the containers | — |

A start opens Docker Desktop if it is closed, starts PostgreSQL (the same check as **Start Local Database**), waits for
Kubernetes, builds the three images and deploys or starts them, checks that both backends answer through the UI, and
opens the browser. Output appears in IntelliJ's Run window. The first start downloads Maven and npm dependencies and
takes a few minutes; later starts reuse Docker's cache. Only one setup runs at a time: starting one stops the other,
because two copies of folio-market-feed-svc would both send the scheduled digest. Stopping deletes nothing.

**One-time setup on the Mac**

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/). For Kubernetes, enable it under
   **Settings → Kubernetes → Enable Kubernetes**, cluster type **kubeadm** or **kind** (each deploy tags new images, so the cluster
   runs the new build), then **Apply & restart**.
2. Clone `folio-portfolio-api`, `folio-market-feed-svc` and `folio-accounts-api` next to `folio-pro-ui`.
3. Create the git-ignored settings files once:
   - `../folio-portfolio-api/.env` from `.env.example` (set `POSTGRES_PASSWORD`). The Kubernetes start creates
     `../folio-portfolio-api/application-k8s.env` from it when that file is missing.
   - `../folio-market-feed-svc/.env` from `.env.example` (Docker Compose) and
     `../folio-market-feed-svc/application-secrets.yml` from `application-secrets.example.yml` (Kubernetes): database
     login and provider keys.
   - `../folio-accounts-api/.env` from `.env.example` (Docker Compose, set `POSTGRES_PASSWORD`). The Kubernetes deploy creates
     `../folio-accounts-api/application-k8s.env` itself when it is missing (database values copied from
     folio-portfolio-api's file, admin `admin` / `admin`, a new token signing key).
4. Stop any backends started with IntelliJ or `mvn spring-boot:run` before **Start All (Docker Compose)**: Compose
   publishes the same ports 8081, 8082 and 8083.

**Using the Docker Desktop app**

- After the first **Start All (Docker Compose)**, the **Containers** view lists a `folio-pro` group with
  `folio-pro-ui`, `folio-pro-api` and `news-scheduler`. Start and stop the whole group (or one service) with its
  ▶ / ■ buttons, open logs by clicking a container, and click `8080:8080` to open the app. Code changes need another
  **Start All (Docker Compose)**, which rebuilds the images.
- Containers that were running when Docker Desktop quit start again when it opens. To have everything come up after a
  restart, turn on **Settings → General → Start Docker Desktop when you sign in to your computer** and the PostgreSQL
  login item (see *Start the database*).
- The Kubernetes Deployments also come back by themselves whenever Docker Desktop starts Kubernetes; after
  **Stop All (Kubernetes)** they stay at 0 until the next **Start All (Kubernetes)**. The commands below do the same
  steps by hand.

## Docker Compose (http://localhost:8080)

`compose.yaml` includes each backend's own `compose.yaml`, so each backend still reads its own `.env`:

```bash
cp ../folio-portfolio-api/.env.example ../folio-portfolio-api/.env          # set POSTGRES_PASSWORD
cp ../folio-market-feed-svc/.env.example ../folio-market-feed-svc/.env      # set POSTGRES_PASSWORD and API keys
docker compose up --build -d
docker compose ps
docker compose logs -f folio-pro-ui        # or folio-pro-api, news-scheduler
docker compose down
```

The backends stay published on http://localhost:8081 and http://localhost:8082 (for Swagger and Postman), so stop
any `mvn spring-boot:run` copies first. The US and India symbol lists are in PostgreSQL (`listed_symbols`).

## Docker Desktop Kubernetes (http://localhost:8090)

Enable Kubernetes in Docker Desktop (Settings → Kubernetes), then create each backend's ignored secrets file once:

- `../folio-portfolio-api/application-k8s.env`: `POSTGRES_URL=jdbc:postgresql://host.docker.internal:5432/folio_pro`,
  `POSTGRES_USER`, `POSTGRES_PASSWORD` (one `KEY=value` per line).
- `../folio-market-feed-svc/application-secrets.yml`: the file you already use for `mvn spring-boot:run`.

```bash
kubectl config use-context docker-desktop
bash scripts/deploy-local-k8s.sh            # optional image tag, default "local-<date and time>"
kubectl get pods,services -n dev
kubectl logs -n dev deployment/folio-pro-ui
```

Every run tags the images with the date and time, because the cluster can keep running its cached copy of a reused
tag. If you pass a tag, use a new one each time. After the smoke tests pass, the script removes the older
date-and-time images. It keeps the current ones, other tags such as `local` (Docker Compose), and the pipeline's commit
images, which each pipeline deploy cleans up itself.

The script builds the three images, deploys each backend with its own `scripts/deploy-local-k8s.sh` (secret,
rollout, readiness check), deploys `k8s/` (namespace `dev`, Deployment, `LoadBalancer` Service on port 8090, which
Docker Desktop publishes on localhost, so no ingress controller is needed) and checks one call to each backend
through nginx, sending an `Origin` header as a browser does. It refuses to run unless the kubectl context is
`docker-desktop`. Remove everything with
`kubectl delete namespace dev`.

The Admin page's folio-market-feed-svc Swagger link opens `http://localhost:8082`; on Kubernetes run
`kubectl port-forward -n dev service/folio-market-feed-svc 8082:80` first. The folio-portfolio-api link works through
nginx in both setups.

# CI/CD and the dev environment

`.github/workflows/security-scan.yml` looks for known vulnerabilities in each image on every push to main, every pull
request and every Saturday, apart from the deploy. `.github/dependabot.yml` opens the weekly update pull requests.

Each repository has a GitHub Actions pipeline (`.github/workflows/ci-cd.yml`). The one here:

| Job | Runs on | Does |
|---|---|---|
| Build and type check | every push, pull request and manual run (GitHub's machines) | docs check, lint, `ng build --configuration production,container`, strict `tsc`, unit tests and coverage |
| Browser tests (three jobs) | the same, side by side with the build | every screen and flow; accessibility in two halves. The test browser is kept between runs |
| Docker image | other branches and pull requests | `docker build`, to prove the image still builds |
| Publish image to GHCR | pushes to `main`, manual runs | pushes the image to the GitHub Container Registry (below) |
| Deploy to dev | pushes to `main`, manual runs on `main`, once enabled | deploys to Docker Desktop Kubernetes on your Mac (namespace `dev`), without waiting for the publish job |

A push with only documentation or assistant rules (`docs/`, `*.md`, `.claude/`, `.github/instructions`, `.github/skills`) runs
the docs check and skips the rest. `scripts/ci-scope.sh` decides it by comparing with the last commit that passed on `main`.
The backends' pipelines work the same way, with two jobs side by side in place of these four: tests with the coverage gate, and SpotBugs.

**GHCR (GitHub Container Registry)** is GitHub's storage for Docker images, like Docker Hub. "Publish" uploads the
image built from each `main` commit, tagged with the commit SHA and `latest`, to `ghcr.io/omkarchorghe16/<repo>`
(listed under **Packages** on the repository page). Any machine or cluster can then run exactly that build, for
example `docker pull ghcr.io/omkarchorghe16/folio-pro-ui:latest`. The dev deploy below does not need it, because it
builds the same commit on the Mac.

**Merged branches are deleted automatically.** `.github/workflows/delete-merged-branches.yml` deletes a pull request's
branch when the pull request is merged (not for forks, and not while another open pull request uses the branch). To
clean up branches merged earlier, run **Actions → Delete merged branches → Run workflow**: with *dry run* ticked it only
lists them. A deleted branch can be restored with **Restore branch** on its pull request page.

## Deploy from GitHub to Docker Desktop (dev)

GitHub's own machines cannot reach Docker Desktop on your Mac, so the deploy job runs on a **self-hosted runner**: the
GitHub Actions runner app installed on the Mac. On every push to `main` it checks out that commit, builds the image
with the Mac's Docker, applies `k8s/` to the `docker-desktop` context and waits for the rollout. It uses the same
names, namespace and Secrets as `scripts/deploy-local-k8s.sh`, so local deploys and **Start All (Kubernetes)** keep
working as before; whichever ran last is what is deployed. Until you finish this setup the deploy job shows as
*skipped* and the rest of the pipeline still passes.

One-time setup (the repositories are public, so do step 1 first):

1. **Protect the Mac from outside pull requests.** In each repository: **Settings → Actions → General**, find the
   setting for fork pull request workflows (*Approval for running fork pull request workflows from contributors*),
   choose the strictest option (*Require approval for all external contributors*, called *all outside
   collaborators* on some accounts) and **Save**. The deploy job never runs for pull requests, but a pull request can change the workflow file; with this
   setting nothing from someone else runs until you approve it.
2. **Deploy once locally** with **Start All (Kubernetes)** (or `bash scripts/folio-pro.sh start k8s`). This creates
   the Kubernetes Secrets the backends need; the pipeline keeps them. (Instead, you can store them in GitHub as the
   repository secrets `APP_SECRETS_ENV` for folio-portfolio-api and `APP_SECRETS_YAML` for folio-market-feed-svc;
   the deploy then updates the Secret on every run.)
3. **Install a runner for each repository.** Personal repositories cannot share one, so do this three times,
   each in its own folder (for example `~/actions-runners/folio-pro-ui`):
   1. Repository → **Settings → Actions → Runners → New self-hosted runner** → **macOS**, and the architecture of
      your Mac (**ARM64** for Apple silicon).
   2. Run the **Download** and **Configure** commands shown on that page in the new folder. When `./config.sh` asks
      for additional labels, enter `folio-dev`; accept the defaults for everything else.
   3. Run it as a background service that starts at login: `./svc.sh install` then `./svc.sh start`.
   4. The runner shows as **Idle** under **Settings → Actions → Runners**.
4. **Turn the deploy on.** In each repository: **Settings → Secrets and variables → Actions → Variables → New
   repository variable**, name `KUBE_DEPLOY_ENABLED`, value `true`.
5. **Try it:** **Actions → the workflow → Run workflow** on `main`, or push to `main`. The run's last job, **Deploy to
   dev (Docker Desktop Kubernetes)**, runs on the Mac; then open http://localhost:8090.

While deploying, Docker Desktop (with Kubernetes) and PostgreSQL must be running on the Mac; if not, the job fails
with a message saying which. After the rollout the UI pipeline also requests the page and one call to each backend
through it, and fails if one does not answer. To pause deploys, set `KUBE_DEPLOY_ENABLED` to `false` or stop the runner
(`./svc.sh stop`). Each deploy builds an image tagged with the commit and removes the images of earlier deploys.

Each repository deploys only its own service, so a push updates that service and leaves the other two running. The
backends use the `Recreate` strategy with at most 5 database connections each: the old pod stops before the new one
starts, so that API is briefly unavailable during its deploy.

An always-on dev cluster in the cloud would need a database it can reach instead of `host.docker.internal`, an
ingress host, and a deploy job that pulls the GHCR image; the manifests and nginx routing stay the same.

## Database backups

`scripts/backup-db.sh` writes `folio_pro` to `../folio-db-backups` (about 16 MB each) and keeps 7 days. launchd runs it every
evening at 20:00, or when the Mac wakes; the log is `backup.log` in that folder. Admin > **Alerts** shows the last good one.

```bash
bash scripts/backup-db.sh             # back up now
bash scripts/backup-db.sh check       # restore the newest one into a temporary database and count its tables
bash scripts/backup-db.sh install     # switch the evening run on (uninstall switches it off; the backups stay)
```

To put a backup back, stop the services first (`bash scripts/folio-pro.sh stop k8s`), back up the present state, then:

```bash
pg_restore --clean --if-exists --single-transaction -h localhost -U folio_pro -d folio_pro ../folio-db-backups/<file>.dump
```

`--single-transaction` changes everything or nothing. The files hold everybody's data: do not commit or share them.
