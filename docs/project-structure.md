# Project structure

```text
src/
  main.ts                 bootstrap: zone change detection, HttpClient, router
  environments/           apiBaseUrl (8081) and accountsBaseUrl (8083); environment.container.ts for the image
  app/
    app.routes.ts         routes, including /watchlists/us and /watchlists/india
    core/                 typed services (all HTTP) and their models, one folder per area:
      auth/               sign in, token storage and refresh, authGuard, adminGuard, the interceptor that adds the token (8083)
      account/            profile, sign-ins and activity (8083); data-export.service (Download my data)
      preferences/        Settings choices saved per account (8083); display-format.ts (date and number format, as signals)
      features/           which pages the signed-in role may open (8083) and featureGuard
      site/               static About and legal text (site-info.ts, with BRAND, the sign in and About copy) and the website details (8083)
      watchlists/         lists, CSV import and export, saved columns (8081); AI analysis of a stock (8082)
      market/             combined US and India market data, symbol search, FMP and Tapetide (8082)
      portfolio/          monthly entries, stock holdings and their prices (8081, 8082), watchlist models (wealth.models.ts)
      sectors/  screener/ sector research and lists (8082), favorites, order and purchases (8081); the AI stock screener (8082)
      etf/  crypto/       catalog (8081) and AI analyses (8082)
      ipo/                IPO screen (8082), favorites and order (8081)
      mutual-funds/       catalog, sync status and AI analysis (8082), favorites and order (8081)
      admin/              admin actions, Swagger and log links, the AI prompt editor (8082), accounts and sign-in activity (8083)
      http/               api-error.ts
    features/             one standalone component per screen
      login/  register/   sign in (with the product copy from BRAND) and registration
      profile/  settings/ the person's own pages; Settings is loaded on demand
      about/              About, Disclaimer, Privacy and Terms (open without signing in)
      admin/              the Admin hub and its pages: accounts, sign-in activity, logs, page access by role, website details
      dashboard/          summary, allocation and holdings; portfolio-entry-rows (rules of the Update portfolio dialog)
      sectors/            sector list, one sector's analysis, its charts and the add dialog
      stocks/             the stock screener
      stock-page/         one stock's analysis page (/stock/...)
      compare/            two stocks, ETFs, funds or coins side by side: the page, one half (compare-side), topics and label matching
      etf/  crypto/       the page, its catalog store (data and saves) and AI analyses
      ipo/                the page, list loading (ipo-lists), detail and AI analysis
      mutual-funds/       the page, mf-store (data and saves), fund table, fund detail, landing view, sync status
      watchlists/         the page (watchlists.component) and its parts: watchlist-table/, watchlist-dropdown/,
                          column-editor/, add-stocks-dialog/, create-watchlist-dialog/, watchlist-csv-actions/,
                          stock-analysis/, market-data/ (provider rows to table values, links, 52-week range)
    shared/components/    ShellComponent (top nav, rail, theme button), stock-search, auth shell, metric card, info layout,
                          legal links, qr-code, brand-points and analysis-preview (sign in and About)
    shared/pipes/         appDate and appNumber (the date and number format of Settings)
    shared/state/         logic used by more than one page: favorite-ordered-list (Sectors, IPO), row-reorder and
                          save-queue (ETF, Crypto, Mutual Funds)
    shared/utils/         pure helpers: list order, sets, pointer and row dragging, download-file
  styles.scss, styles/    global styles, one file per area; _theme.scss holds every color twice (dark, light), _compact.scss the compact tables
proxy.conf.json           dev-server proxy for the folio-market-feed-svc (8082) path prefixes
Dockerfile                UI image: Angular production build served by nginx
docker/nginx.conf.template  nginx routing for the image (replaces proxy.conf.json in containers)
compose.yaml              UI + both backends in Docker (includes the backends' compose files)
k8s/                      UI Deployment and LoadBalancer Service (namespace dev)
scripts/deploy-local-k8s.sh  builds and deploys all three services to Docker Desktop Kubernetes
scripts/folio-pro.sh      one-click start/stop of all three services (Kubernetes or Docker Compose)
.github/workflows/ci-cd.yml  build, browser tests, image, GHCR publish and dev deploy (self-hosted runner on the Mac)
scripts/ci-scope.sh          tells the pipeline when a push has only documentation
scripts/start-local-db.sh starts PostgreSQL, checks the login and opens pgAdmin
.run/                     shared IntelliJ run configurations
docs/architecture.md      the system today: parts, technologies, flows, data owners, weak points
docs/architecture-decisions.md  what was decided, when and why
WealthManagement.drawio   system diagram
```
