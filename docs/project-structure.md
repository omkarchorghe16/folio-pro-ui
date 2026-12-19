# Project structure

```text
src/
  main.ts                 bootstrap: zone change detection, HttpClient, router
  environments/           apiBaseUrl (8081), accountsBaseUrl (8083) and currentUserId (1); environment.container.ts for the image
  app/
    app.routes.ts         routes, including /watchlists/us and /watchlists/india
    core/                 typed services (all HTTP) and their models, one folder per area:
      watchlists/         lists, CSV import and export, saved columns (8081); AI analysis of a stock (8082)
      market/             combined US and India market data, symbol search, FMP and Tapetide (8082)
      portfolio/          monthly entries, stock holdings and their prices (8081, 8082), mock data (wealth.service.ts)
      sectors/            sector research and lists (8082), favorite sectors and sector order (8081)
      etf/  crypto/       catalog (8081) and AI analyses (8082)
      ipo/                IPO screen (8082), favorites and order (8081)
      mutual-funds/       catalog, sync status and AI analysis (8082), favorites and order (8081)
      admin/              admin actions, Swagger and log links, the AI prompt editor (8082)
      http/               api-error.ts
    features/             one standalone component per screen
      dashboard/          summary, allocation and holdings; portfolio-entry-rows (rules of the Update portfolio dialog)
      sectors/            sector list, one sector's analysis, its charts and the add dialog
      stock-page/         one stock's analysis page (/stock/...)
      etf/  crypto/       the page, its catalog store (data and saves) and AI analyses
      ipo/                the page, list loading (ipo-lists), detail and AI analysis
      mutual-funds/       the page, mf-store (data and saves), fund table, fund detail, landing view, sync status
      watchlists/         the page (watchlists.component) and its parts: watchlist-table/, watchlist-dropdown/,
                          column-editor/, add-stocks-dialog/, create-watchlist-dialog/, watchlist-csv-actions/,
                          stock-analysis/, market-data/ (provider rows to table values, links, 52-week range)
    shared/components/    ShellComponent (top nav + rail), stock-search, auth shell, metric card
    shared/state/         logic used by more than one page: favorite-ordered-list (Sectors, IPO), row-reorder and
                          save-queue (ETF, Crypto, Mutual Funds)
    shared/utils/         pure helpers: list order, sets, pointer and row dragging
  styles.scss, styles/    global styles, one file per area
proxy.conf.json           dev-server proxy for the folio-market-feed-svc (8082) path prefixes
Dockerfile                UI image: Angular production build served by nginx
docker/nginx.conf.template  nginx routing for the image (replaces proxy.conf.json in containers)
compose.yaml              UI + both backends in Docker (includes the backends' compose files)
k8s/                      UI Deployment and LoadBalancer Service (namespace dev)
scripts/deploy-local-k8s.sh  builds and deploys all three services to Docker Desktop Kubernetes
scripts/folio-pro.sh      one-click start/stop of all three services (Kubernetes or Docker Compose)
.github/workflows/ci-cd.yml  build, image, GHCR publish and dev deploy (self-hosted runner on the Mac)
scripts/start-local-db.sh starts PostgreSQL, checks the login and opens pgAdmin
.run/                     shared IntelliJ run configurations
docs/architecture.md      architecture plan and what is built so far
WealthManagement.drawio   system diagram
```
