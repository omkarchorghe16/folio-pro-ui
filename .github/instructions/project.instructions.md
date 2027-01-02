---
applyTo: '**'
---

# Project rules: Folio Pro Angular app

Repository-specific rules. The shared rules in the other `.github/instructions/` files (managed by
dev-standards) also apply; where this file is more specific, it wins. Edit this file here.

## Database

Local and dev (Docker, and Kubernetes namespace `dev`) use one database: `folio_pro` on the Mac's PostgreSQL.
Never create another one in Docker or Kubernetes (no database service, StatefulSet or volume). Tests keep their
throwaway databases.

## Backends

- `folio-portfolio-api` (8081): monthly portfolio entries, stock holdings, watchlists (and the order of the watchlist dropdown, `watchlists_*.sort_order`), favorites (stocks, lists and research sectors), the research sector order, CSV import,
  column preferences. URLs
  come from `environment.apiBaseUrl`.
- `folio-market-feed-svc` (8082): Finnhub and FMP (US), Tapetide and Upstox (India) market data, US symbol search and digests under the relative
  `/api/research`, `/api/market`, `/api/fmp`, `/api/india`, `/api/us` and `/api/digest` paths served by the dev proxy (`proxy.conf.json`). `SectorsService` calls
  `/api/sectors` and `/api/stocks` at `environment.marketFeedBaseUrl`; its Swagger link uses
  `environment.devDocsBaseUrl`.
- Market data: `UsMarketService` (`/api/market/us`) and `IndiaMarketService` (`/api/market/india`) return values
  already merged by folio-market-feed-svc, with source and time (`market-polling.ts` repeats the request while the
  service refreshes). The watchlist pages (`applyUsMarketRow`, `applyIndiaMarketRow`) and dashboard holdings use
  them. Do not add merge rules to the app. A new company column needs the field in the service's company record, named
  like the column. `/api/india/tapetide/status` reports when the backend has paused Tapetide.
- The user's sector order is saved by `SectorOrderService` (8081, per user and market); `sector-order.ts` only arranges
  the list. Do not allow moves before the saved order is loaded. The Sectors and IPO pages get favorites, dragging, arrow-key
  moves and saving from `FavoriteOrderedList` (`shared/state/favorite-ordered-list.ts`); change that behavior there, for
  both pages, and give a new page of this kind its own options rather than a copy.
- IPO page (`features/ipo`, `IpoService`, `/api/ipo` on 8082): US calendar from Finnhub, India lists and details from
  Upstox. It reuses the Sectors page layout (`sectors-page ipo-page` styles). Pure helpers (timing text, sorting,
  formatting) are in `ipo-view.ts`; keep the provider text out of the screen. The AI analysis (`ipo-analysis.component.ts`,
  `IpoService.getAnalyses/requestAnalysis/watchPending`) works like the sector detail: saved analyses show at once, and a
  provider is called only when the user presses Fetch AI (never on opening an IPO,
  because each call uses free quota). The prompt is the owner's file in `folio-market-feed-svc`; do not copy or edit it here.
  The Listen button is the Sectors `SectorAudioComponent`, reused with the IPO's name; keep the analysis markup in blocks
  (`h4`, `p`, `li`, `div`, `dt`, `dd`) so `collectReading` reads each as its own sentence. Favorites and the order of the
  list are saved by `IpoPreferencesService` (8081, per user and market, by IPO id) through `FavoriteOrderedList`, arranged by
  `moveWithinGroup` and `orderIpos`; the order saved is of every loaded IPO, so reordering is off while a status failed.
  `ipo-lists.ts` loads the lists of a market.
- The favorite chips (`FavoriteBarComponent`) have no drag handle: the whole chip is dragged, after a few
  pixels, so a click still opens the list. Their order is part of the one watchlist order (`saveWatchlistOrder`);
  `reorderWithin` moves favorites only among the places favorites already hold.
- ETF page (`features/etf`, `EtfCatalogService`, `/api/v1/etf-catalog/{us|india}` on 8081): it reuses the Sectors page
  layout and styles (`sectors-page etf-page`). It shows ETF types only (the owner's two "ETFs by Type" files, imported with
  Import CSV: type names in the first row, symbols below); there is no add-ETF or sector button on purpose. The API
  still knows the kind `SECTOR`, the UI ignores it. Types, ETFs, their order and favorites are saved in the portfolio
  API's own `etf_*` tables; do not reuse the watchlist or research tables for it. `EtfCatalogStore` (`etf-catalog-store.ts`)
  holds the catalog and saves reordering and favorites through one queue (`createSaveQueue`, one at a time, so the last move
  wins); a failed order save loads the catalog again, a failed star puts the star back. Dragging and the arrow keys are
  `RowReorder` (`shared/state/row-reorder.ts`, also used by Crypto and Mutual Funds); `viewGroups` is in `etf-view.ts`. The menu on the left (Favorites / All, closing
  headings, Show all, Arrange) is `SideMenu` (`shared/state/side-menu.ts`) with `MenuHeadingComponent`, shared by the same three pages: change its behaviour there.
  CSV import and export are `EtfCsvActionsComponent`. The research-site icons of a picked ETF (`EtfResearchLinksComponent`)
  and of the watchlist rows are one component and list (`shared/components/research-links`, `shared/utils/research-links.ts`);
  change a site there, and add its switch (`link-<group>-<website>`) in a migration of folio-accounts-api, because Admin > Page and website access shows only
  websites that have one. Mutual funds use `FundResearchLinksComponent` with the same list file. TradingView's US address has no exchange on purpose (it finds it), while Google Finance needs one,
  which the ETF page and the US
  watchlist take from the US symbol directory. Rows cannot move while a filter is typed, because only the matching rows are shown. Clicking an ETF shows
  `EtfAnalysisComponent` (`EtfAnalysisService`, `/api/etfs/{us|india}/analysis` on 8082, in `proxy.conf.json`), built like
  `EtfTypeAnalysisComponent` with Gemini, Groq and Listen; it is found by market and ticker, and the ETF's name and types go
  to the prompt as data. Its prompt (`etf-analysis-prompt.txt`) is the owner's file in `folio-market-feed-svc`.
  Import and export are icon-only buttons (`icon-only` class, `title` and `aria-label` carry the name) on the ETF and watchlists
  pages; keep any new import or export control icon-only too. Favorite types (`EtfGroup.favorite`, `setGroupFavorite`) go through
  the same save queue as favorite ETFs.
  Clicking a type shows `EtfTypeAnalysisComponent` (`EtfTypeAnalysisService`, `/api/etf-types/{us|india}/analysis` on 8082,
  also listed in `proxy.conf.json`), built like `IpoAnalysisComponent`; `selectedTypeId` and `selectedId` replace each other.
- Crypto page (`features/crypto`, `CryptoCatalogService`, `/api/v1/crypto-catalog` on 8081): US only, every account gets a copy of the owner's starting list the first time it opens the page empty (`CryptoStarterCatalog` in folio-portfolio-api, once per account), so there is no market
  switch. It reuses the Sectors page layout and styles (`sectors-page crypto-page`); `CryptoCatalogStore` holds the catalog
  and saves, `RowReorder` moves rows and its helpers are in `crypto-view.ts`. Unlike the ETF page, groups, coins, their order and the stars all
  belong to the user (`user_id` on `crypto_categories` and `crypto_coins`); there is no import or export on purpose, only
  **Add group** and **Add coin** (a coin needs at least one group). Clicking a group or a coin shows `CryptoAnalysisComponent`
  (`CryptoAnalysisService`, `/api/crypto/analysis` on 8082, in `proxy.conf.json`), built like `EtfTypeAnalysisComponent` but with
  a `kind` of `COIN` (found by ticker) or `GROUP` (found by name); `selectedGroupId` and `selectedCoinId` replace each other.
  Its prompt (`crypto-analysis-prompt.txt`) is the owner's file in `folio-market-feed-svc`; do not copy or edit it here.
- Stock screener (`features/stocks`, `ScreenerService`, `/api/screener` on 8082, in `proxy.conf.json`): the filters are
  `ScreenerFilters` and the choices of the drop-downs are in `core/screener/screener-options.ts`; their text is what the AI is
  told, so it is data and the backend limits it to 60 characters. Saved lists load after a short pause when the filters change
  (`POST /api/screener/saved`); the AI is called only by the Search buttons (`POST /api/screener`, which waits for the answer).
  Its prompt (`screener-prompt.txt`) is the owner's file in `folio-market-feed-svc`; do not copy or edit it here.
- Logs page (`/admin/logs`) links (`core/admin/log-links.ts`, `environment.logsBaseUrl`): they use the Grafana dashboard's uid
  `folio-logs`, its `app` and `search` variables and its panel ids (2 Errors, 3 Warnings, 4 All logs). Change them together
  with `k8s/logging/folio-logs-dashboard.json`.
- Mutual Funds page (`features/mutual-funds`, India only): the catalog comes from folio-market-feed-svc
  (`MutualFundService`, `/api/mutual-funds` on 8082, in `proxy.conf.json`), which copies it from Groww's internal API into its own
  `mf_*` tables; the UI never calls Groww. Favorites and order are in folio-portfolio-api (`MutualFundPreferencesService`,
  `mutual_fund_favorites` and `mutual_fund_orders`, V23), keyed by scheme code and category key (`equity-flexi-cap`). It reuses the
  Sectors layout, `RowReorder` and `DonutChartComponent`; `MfStore` (`mf-store.ts`) holds the catalog, favorites, order and
  saves, and its helpers are in `mf-view.ts`. **Buy** records a purchase (`MfPurchaseDialogComponent`, `MutualFundPurchasesService`,
  `mutual_fund_purchases`, V31), which `features/portfolio/mutual-funds` values and splits. An entry is a SIP or a lump sum; `mf-entry.ts` is the only place that says
  what one comes to (typed totals first, then instalments from past NAVs). Without units it has no value (`—`). The size of the companies in a fund comes from `companyMarketCapCrore` (8082, by name) and `SIZE_LIMITS`, never from an AI; a renamed company that shows as "Size not known" goes into `CompanyMarketCapService` there. A company the catalog lists under a former name goes into `RENAMED` in `fund-overlap.ts`. `MfSyncStatusComponent` must keep explaining a Groww 429 pause (`pausedUntil`): the backend never retries a 429
  and refuses syncs until the pause ends, so the page must not offer a way around it. Keep "Data as of" and the market-risk
  disclaimer on every view. The analysis prompts (`mf-category-analysis-prompt.txt`, `mf-fund-analysis-prompt.txt`) are the
  owner's files in folio-market-feed-svc.
- AI analysis waits (Sectors, IPO, ETF types, ETFs, Crypto and Mutual Funds): show `AiProgressComponent` (`features/sectors/ai-progress.component.ts`)
  while the saved analysis loads, while the request is sent (`requesting`) and while a provider writes (`pending`), and keep the
  **Fetch AI** button disabled meanwhile (`busy`). Every AI analysis has that one button and sends
  `provider=AUTO` (never a provider choice; admins switch providers); it shows the newest analysis (`latestAnalysis`) and
  failures with `app-ai-failure` (no provider names in them). The button is `app-fetch-ai-button`, which also disables itself when the
  saved analysis was written today, except for an admin (`core/ai/written-today.ts`): never put a button of your own on an analysis.
- Stock search and page: `shared/components/stock-search` (in `ShellComponent`) searches the US and NSE symbol lists,
  equities only, and opens `/stock/:market/:symbol` (`features/stock-page`). The page fills a watchlist row from
  `/api/market` (`toStockItem`), so values are formatted as on the watchlists, and shows `StockAnalysisComponent`, the
  popup's own analysis, so both use the same `stock_ai_analyses` rows; do not give the page its own AI call or store. A
  ticker that no list, watchlist or provider knows is not analysed.
- Industries belong to a sector: the same `SectorDetailComponent` and service calls take an optional industry.
- Sectors page: `SectorResearchService` (`/api/research`) and `FavoriteSectorsService` (8081, favorites per user and
  market). Only the **Fetch AI** button may call AI. Show analysis values as text, never as HTML, and keep the notice that
  figures are AI estimates. Its shared styles are the file `src/styles/_sectors.scss`; keep the order
  of the chart colors in `sector-charts.ts` (checked for color blindness) and never state something by color alone. A new
  report section needs an `id` and an entry in `sector-sections.ts`, and must read well in the print rules.
  Listen reads the text on screen (`sector-reading.ts`) so it can be highlighted: mark charts and diagrams
  `data-narration="skip"`.
- The cards of every AI analysis follow one reading order (`docs/screens.md`, "The order of an AI analysis"), with
  `<app-analysis-sections stage="…">` after the fixed cards of each stage. Put a new card in its stage, and make the same
  change in the iOS app's `ReadingOrder.swift`.
- Buttons: every button takes one of the classes of `src/styles/_buttons.scss` (`research-button`, `secondary-button`,
  `primary-button`…, with `icon-only` for an icon). That file alone says how buttons look; a page or component only
  places them, and adds no color variants. A new kind of button goes into that file.
- Default views: ETFs, Crypto, IPO, Sectors and Mutual Funds always open on their landing component, never on the last item, and `app-menu-home` leads back to it. Cards are
  `app-landing-card` and `app-latest-analyses` (`shared/components/landing`) in `.landing-cards`. They show only saved data and call no AI or provider; a saved price is
  shown with its day. An analysis page without an analysis shows `app-no-analysis`, with the related items inside it.
- Bringing a picked item into view goes through `showTop` (`shared/utils/show-top.ts`) or `appShowTopOnChange`, never a smooth scroll: content that arrives stops it.
- Favorites on top of a page (Sectors, watchlists) are `shared/components/favorite-bar`: it only asks, and the
  page applies the order, marks the selected item and saves through the list's existing order endpoint.
- AI analysis layout: put analysis cards in `.ipo-cards.ai-cards` (or `app-sector-analysis-view`): **one column**, the
  topics one after another in reading order, never two cards side by side. **Drawn first, words after** (owner, 2027-01-01: understood at first sight, good
  spacing before a full page): the verdict with its dials is the first card, and a figure, level, share, return or list goes into a component of
  `shared/components/analysis-visuals` (or `app-analysis-drivers`, `app-fundamentals-card`), never a plain list or paragraph. Text is `app-analysis-text` (the point first, short lines).
  A bar needs a true scale: part of a whole, a zero line or the largest of the same measure. `.ipo-ai-list` entries stand two in a row. A table goes in a `.table-wrap` or `.table-scroll` box. The `.detail-header` of the analysis stays on top while it
  scrolls and holds Listen, Fetch AI and, for a stock, ETF, fund or coin, `app-compare-link`. All of it is in `src/styles/_analysis-layout.scss`, for every analysis
  (owner, 2027-01-01); add no rule for one page. `e2e/analysis-flows.spec.ts` and `e2e/mutual-fund-analysis.spec.ts` check it. The stock table of an analysis is
  `shared/components/stock-table`.
- Every menu entry opens its page from any page, at any time. A route guard must never wait long for a service: first load at most 4 seconds
  (`waitAtMost`), later renewals in the background. Page files that a deploy replaced are handled by `core/navigation/` (`PagePreloading`,
  `NavigationStatus`); a failed click always says so. `e2e/navigation.spec.ts` checks it.
- Sign in and registration are real and live in `../folio-accounts-api` (8083, `core/auth/`); folio-portfolio-api checks the
  token: the user ID of every data call is the signed-in account's id (`currentUserId()` in `core/auth/current-user.ts`, read per
  call, never kept in a field), `authInterceptor` sends the token to every `/api/v1` call of the accounts and portfolio services (not
  to folio-market-feed-svc, whose AI analyses and caches are shared by all users), and the admin (account 1) owns the data stored
  before sign in. Every route except `/login` and `/register` sits
  behind `authGuard`. `accountsBaseUrl` (environment files) and the nginx `ACCOUNTS_API_URL` point at the accounts service;
  its paths `/api/v1/auth`, `registration`, `accounts` and `admin` must stay ahead of the `/api/v1/` portfolio rule in
  `docker/nginx.conf.template`. Tests and e2e flows use `stubBackends(page, [], { signedIn: false })` to start signed out. The token carries a session id and
  works only while that sign-in is active, so a 401 from the accounts service on a call that needs the token means the
  sign-in was ended (from another device, by an admin, or by a password change): `authInterceptor` drops the session and goes
  to `/login`. A page behind the sign in never stays open without a session (`leaveEndedPage` in `core/auth/session-ended.ts`, called by `SessionWatcher` and the
  interceptor), so pages need no handling of their own for an ended session. Menu pages can be switched off by the admin (`core/features`, table `feature_flags` in folio-accounts-api): `authGuard` refreshes the list, `featureGuard('<key>')` closes a route and `ShellComponent` hides the links, so a new menu page needs a key in the `V4` migration style, rows in `role_feature_access` and `mobile_feature_access` (iOS and Android, separate switches), a guard on its route and an `isEnabled` check in the shell. Sign out is the last button of the side menu. The Profile page and the registration form share their field rules in `core/auth/account-form.ts`.
- Dashboard and Portfolio page: US and India amounts are never converted or added together. The dashboard has the summary
  cards and Portfolio allocation; the Portfolio page (`features/portfolio`) has All portfolios, Stocks & ETFs by sector and
  the stocks & ETFs panels, reusing the components in `features/dashboard`. Stock holdings are valued in the browser
  (`holding-calculations.ts`). Stocks, ETFs and (India) Mutual funds
  amounts come from what is held (`FundPortfolioStore.heldFunds` for the funds) unless the user chose the typed amount (`portfolio-valuation.ts`, `PortfolioStore`; the choice
  is in 8081 `portfolio_manual_values`); do not copy holdings values into the monthly entries. Money and quantities on
  these two pages go through `AmountPrivacy` (`shared/state/amount-privacy.ts`), so that the eye button hides them. The growth charts are hidden for now.
- **Decimals on the Dashboard and Portfolio page, every card, table and widget** (owner, 2026-12-31): never more than two, always through
  `features/dashboard/dashboard-format.ts`, never `toFixed` or a number pipe in a component. Percentages and shares: exactly two
  (`formatSignedPercent`, `formatShare`). Shares and units: at most two (`formatQuantity`; less than 0.01 shows as `<0.01`). Money: whole
  rupees and dollars (`formatMoney`). NAV: at most two (`rupees`). Only popups where units are typed or checked show every saved decimal
  (`formatExactQuantity`), because a rounded number can be more than what is held. Round only what is shown, never what is calculated or saved.
- **What is sold is not counted as held** (owner, 2026-12-31): current amounts, splits, overlaps and fund counts use
  `FundPortfolioStore.held` at the latest NAV; sold units appear only in Sold mutual funds, the patterns about sales and Profit from sales.
- Every screen uses a real backend; there is no mock data service. A new screen starts with its own typed service.

- Colors: never write a hex color in a component or style sheet. Use a theme variable (`var(--panel)`, `var(--text)`, `var(--primary)`, ...) or, for a color without a name, `var(--c-<hex>)` after adding it to **both** blocks (dark and light) of `styles/_theme.scss`. Dark is the default; light is `:root[data-theme='light']`. Check a new screen in both themes. Exceptions: white on a colored button or logo tile, the chart palette, the QR code and the print styles.
- Settings page (`features/settings`, `PreferencesService`, `GET/PUT /api/v1/accounts/me/preferences` on 8083): default market, theme (dark by default, light; also the top bar button, `PreferencesService.toggleTheme()`), date and number format, compact tables, AI provider and hide amounts, saved per account; plus Download my data (`core/account/data-export.service.ts`). A page that should honor a choice reads `PreferencesService.preferences()` when it starts (`marketOf` spells the market the way the page does); `AmountPrivacy` starts from `hideAmounts`. A new menu page needs its route in `PAGE_ROUTES` to be offered as a start page. Dates and grouped numbers go through `core/preferences/display-format.ts` (`formatDate`, `numberLocale`, the `appDate` and `appNumber` pipes), never `DatePipe`, `DecimalPipe` or a fixed locale, so the date and number format of Settings applies; a new analysis starts with `PreferencesService.analysisChoice()` and shows `preferences().aiProvider` first. Planned later work: `docs/long-term-todo.md`.
- Website pages (About, Disclaimer, Privacy, Terms) are open without sign in (routes outside `authGuard`, `InfoLayoutComponent`). Their text is static in `core/site/site-info.ts` and is the owner's to review. The company contact and the Android and iOS store links are in folio-accounts-api (`site_settings`, `SiteSettingsService`, `GET /api/v1/site` open, `PUT /api/v1/admin/site` admin) and edited on `/admin/site`; empty values are hidden, and a store link is drawn as a QR code in the browser (`QrCodeComponent`).

## Containers

- `Dockerfile` builds with `--configuration production,container` (`environment.container.ts`: `apiBaseUrl` and `marketFeedBaseUrl` are `''`)
  and serves the app with nginx. `docker/nginx.conf.template` does the dev proxy's job: `/api/v1/*` and the Swagger
  paths go to folio-portfolio-api, every other `/api/*` path to folio-market-feed-svc.
- nginx sends a Content-Security-Policy (own origin only). A new outside origin, inline script or frame is blocked until
  `docker/nginx.conf.template` allows it; `ng serve` does not show this, so check it on the image. Never put `add_header` in
  a `location`: nginx then drops the security headers there.
- A new backend path outside those prefixes must be added to both `proxy.conf.json` and
  `docker/nginx.conf.template`. A new environment field must be added to both environment files.
- `compose.yaml` includes the backends' own compose files; `scripts/deploy-local-k8s.sh` calls their own
  `scripts/deploy-local-k8s.sh`. Backend container settings belong in the backend repositories.
- `scripts/folio-pro.sh <start|stop> <k8s|docker>` is the one-click entry point behind the `.run/` IntelliJ
  configurations. It runs under macOS `/bin/bash` 3.2 from an IDE: no bash 4 features, and set `PATH` itself.
- `.github/workflows/ci-cd.yml` builds, type-checks and runs the browser tests side by side on every push and pull request
  (a push with only documentation skips them, `scripts/ci-scope.sh`), then publishes the image to GHCR from `main`, and deploys to Docker Desktop Kubernetes through the self-hosted runner labelled
  `folio-dev` when the repository variable `KUBE_DEPLOY_ENABLED` is `true`. The backends have the same
  deploy job; keep the three alike. Their other jobs are the tests and SpotBugs, side by side. The deploy job must never run for pull requests (the repositories are public).
- `k8s/logging/` is the dev log viewer (Loki, Alloy, Grafana on http://localhost:3000), deployed by
  `scripts/deploy-local-logging.sh` from `start k8s`, not by the pipeline. It selects pods by their `app` label and
  reads the level and multiline stack traces from the log format (`alloy.yaml`): change it with a backend or nginx
  log format. Grafana is published to the local network, so keep its login on. The password comes from the ignored `.env`
  (`GRAFANA_ADMIN_PASSWORD`, local default `admin`).
- After changing container files, check `docker compose config` and, when Docker is available,
  `docker compose up --build -d` and http://localhost:8080.

## Observability

Dashboards of all three apps live here, in `k8s/logging/*-dashboard.json`, fed by Prometheus
(`k8s/logging/prometheus.yaml`) and Loki; `docs/monitoring.md` lists them. A new backend or metrics source is added to
the scrape list. A backend feature that needs a panel changes it in this repository.

## Local dev environment

- Docker Desktop Kubernetes, namespace `dev`: app on 8090, logs on 3000. A push to `main` redeploys that repository
  through the self-hosted runner. The README "Quick start" table lists the commands and URLs; keep it current.
- `scripts/deploy-local-k8s.sh` tags every run with the date and time (the cluster may cache a reused tag) and
  removes older timestamped images after its smoke tests. Its smoke test sends an `Origin` header.
- `docker/nginx.conf.template` must not send `X-Forwarded-Proto`: the backends then reject browser requests with 403.

## Components

- The Admin page's AI prompt editor is `AdminPromptsComponent` with `PromptDialogComponent` (`PromptService`,
  `/api/prompts` on 8082, in `proxy.conf.json`). The prompts stay the owner's: the app shows and saves what they type.

- **Toggles** (owner, 2027-01-01): every US / India switch is `app-market-toggle`, and every other choice between two to five short
  options (this or that) is `app-choice-toggle`, both in `shared/ui`. Do not write an own pair of buttons, a segmented control or a select
  for it. Tabs that open another part of a page stay `app-tab-bar`; a select stays for longer lists; on and off stays a checkbox.
- Every card of the Admin page starts with an `app-admin-icon`; a new card gets its own picture in `admin-icon.component.ts`. A new entry of
  `ADMIN_ACTIONS` names its `jobs` or its `check`, so that the card shows when it last ran (`core/admin/last-runs.ts`).
- Reuse `ShellComponent` for product pages.
- Load large pages with `loadComponent` (dashboard and watchlists do) to stay within the 500 kB initial budget.
- `main.ts` enables `provideZoneChangeDetection`. Every component is `OnPush` (no `Eager` is left): state that
  changes after an HTTP call, a timer or a pointer drag lives in a `signal`, and a `Set`, `Map` or array in a
  signal or an `@Input` is replaced with a new one, never changed in place (`WatchlistsComponent` shows both).
- A template over about 40 lines goes in `<name>.component.html`, styles over about 6 lines in
  `<name>.component.scss`; shorter ones stay inline. Templates use `@if`/`@for` only (no `*ngIf`/`*ngFor` is left). New code uses
  `input()`, `output()` and `inject()`; the remaining `@Input()` and constructor injection change when their file changes.
- The `core/<area>/` folders are account, admin, ai, auth, crypto, etf, features, format, http, ipo, market, mutual-funds,
  notes, portfolio, preferences, screener, sectors, site and watchlists.
- `src/styles.scss` loads the `src/styles/_<area>.scss` files in order; the order decides which rule wins.
- The "Update portfolio" dialog's row rules (what is summed, hidden, deleted, rejected and saved) are in
  `portfolio-entry-rows.ts`; `portfolio-entry-dialog.component.ts` keeps loading, focus and the dialog.

## Models and watchlist tables

- Watchlist models live in `core/portfolio/wealth.models.ts`.
- A new watchlist table column needs a `WatchlistMetricKey`, an entry in `WATCHLIST_COLUMNS`
  (`features/watchlists/watchlist-columns.ts`); `columnValue` (`column-values.ts`) reads it from the item's metrics.
- Keep provider mapping, sorting and formatting as pure functions (`features/watchlists/market-data/` and the
  files beside `watchlists.component.ts`); research links are in `shared/utils/research-links.ts`. The page holds state and saves; its parts (table, dropdown, popups) get
  inputs and emit what the user did.
- Favorite stocks are saved by `WatchlistsService.setStockFavorite`; `stored-favorites.ts` only migrates old
  browser values.
- A stock or ETF ticker written by an AI gets `<app-add-to-watchlist [market] [symbol] [name]>` beside it (stock tables:
  pass `market` to `app-stock-table`). Pages that show watchlist contents listen to `WatchlistAdditionsService`. No + on
  crypto coins.
- On ETF rows the AI button opens `EtfAnalysisComponent` in a popup (it never calls a provider by itself: the person presses Analyse), so it reads and saves the same
  `etf_fund_analyses` rows as the ETFs page; do not give the watchlists their own ETF analysis store. ETFs are listed
  after the stocks on both watchlists.
- On stock rows the Company description column's AI button opens `StockAnalysisComponent` in a popup
  (`StockAnalysisService`, `/api/stocks/{us|india}/analysis` on 8082, in `proxy.conf.json`). The popup's `StockSubject` is
  built once on open, so a price refresh does not reload it. Opening it reads the saved analysis; it asks a provider
  (`AUTO`: Gemini, then Groq) only when nothing is saved, nothing is being written, no failure is shown and a provider is
  configured. Never call a provider just to open the popup when an analysis is saved. Names are cut to the characters the
  backend accepts before they are sent.

## Tests and verification

- **Before a push, run only what the change needs** (owner, 2026-12-28); the pipeline runs everything before it deploys. Always:
  `npx tsc --noEmit -p tsconfig.app.json` and ESLint and Prettier on the changed files. Then the specs of the changed folder
  (`npx ng test --watch=false --include='src/app/features/portfolio/**/*.spec.ts'`) and, for a changed screen, its browser test
  (`npx playwright test flows -g "watchlist"`). No full `npm test`, `npm run e2e`, `lint:all` or build, except for a change that
  reaches everywhere, such as a version update, a shared component or `src/styles`. This wins over the shared skills and the
  checklists. Text and rules need only `npm run docs:check`.
- `npm test` runs the Vitest specs (`@angular/build:unit-test`, `src/test-setup.ts`); CI runs it. Add specs for
  changed logic, then verify with `npx ng build` and the strict `tsc` check. CI runs `npm run test:coverage`: the
  thresholds in `angular.json` (`coverageThresholds`) only go up; raise them when coverage rises, never lower them to
  pass. `npm run e2e` (Playwright, `e2e/smoke.spec.ts`) opens every screen with the backends stubbed and fails on a
  script error or a console error; a new route is added to its `SCREENS` list, and a call whose page reads fields from an
  object gets a correctly shaped answer in `SHAPED_ANSWERS` (`e2e/support.ts`). `e2e/flows.spec.ts` clicks through the
  main paths (top navigation, stock search to the stock page, a watchlist, saving a prompt on Admin); a new main path
  gets its own flow there, with its stubs passed to `stubBackends`.
- For watchlist changes, load `/watchlists/us` and `/watchlists/india` with all three services
  running.

## Architecture diagram and API coverage

Two artifacts must move with every feature, so the owner can always trust them:

- **Architecture diagram**: `public/architecture/index.html` (served at `/architecture/index.html`, and shown inside the app on
  **Admin > Architecture**, `/admin/architecture`, in an iframe that takes the app's theme). It is hand-written, self-contained HTML and SVG: system overview, sign in and token flow,
  which calls carry a token, a data request, AI analysis flow, retries and pauses, scheduled jobs, databases, environments. A
  change to a route, screen, service, endpoint, token or role rule, provider, retry or pause rule, scheduled job, database or
  deploy step edits the matching diagram or table **in the same commit** and sets "Last reviewed" at the top. If nothing in it
  needed to change, say so in the final answer.
- **API endpoint coverage**: `src/app/core/admin/api-coverage.ts` lists every endpoint of folio-accounts-api, folio-portfolio-api
  and folio-market-feed-svc and the file that calls it (`null` = no screen). The Admin page shows the ones with no caller, per
  backend, on the Architecture page. When this app starts or stops calling an endpoint, or a backend adds, removes or renames one (each repository's
  `docs/api-reference.md`), update it. Admin > **Endpoints** (`/admin/endpoints`) joins it with `src/app/core/admin/ios-endpoint-usage.ts` (the
  endpoints the iOS app calls; change it in the same commit as the iOS change) and `endpoint-catalog.ts` (what each endpoint does; generated by
  `python3 scripts/generate-endpoint-catalog.py` from the backends' `docs/openapi.json`). After any of the three changes run
  `node scripts/generate-endpoint-usage-doc.mjs` to rewrite `docs/endpoint-usage.md`.
- **Design tokens**: write `var(--color-...)`, `var(--radius-...)`, `var(--text-...)`, `var(--space-...)`, never a hex colour or a `--c-xxxxxx` name in a page or component; add a missing token to `styles/_tokens.scss` and `_theme.scss`. `npm run tokens:check` must pass (`docs/design-system.md`).
- **Lint and accessibility**: `npm run lint:all` must pass (it includes the Prettier check; run `npm run format` first; ESLint has no warnings and `--max-warnings 0` keeps it so; a popup uses `appFocusOnOpen`, not `autofocus`, and a backdrop closes it with `(appBackdropClick)`, never a `(click)` condition that can be `false`, because Angular then cancels links and checkboxes in the popup; a mouse-only shortcut needs `eslint-disable-next-line ... -- reason` naming how the keyboard does it); `e2e/accessibility.spec.ts` lists the known axe findings per screen, and a new one fails the test.
- **Shared UI**: a new dialog, error message, badge, empty state, card or read-only table uses the component in `src/app/shared/ui/` (`docs/design-system.md`), not new markup and styles.
- **SLOs**: Admin > Metrics (`core/admin/slo-items.ts`), `docs/slos.md` and the Grafana dashboard `k8s/logging/folio-slo-dashboard.json` state and measure the objectives; change a target or a panel in all three in the same commit (the `panel` ids must match the dashboard).
- **Pending work lists**: `src/app/core/admin/todo-items.ts` is shown under the diagram (web app and iOS app). It mirrors
  `docs/long-term-todo.md` and the iOS repository's `docs/roadmap.md`; when an item is added, started or finished in either,
  change both in the same commit.
- Start page: every sign in, and every visit to `/` or `/login` while signed in, goes to `/admin` for an admin and `/dashboard`
  for anyone else (`PreferencesService.startRoute`). It is not a Settings choice; do not add one.
- Swagger cards on the Admin page (`core/admin/api-docs.ts`) cover all three services; a new backend gets a card and an
  Dev Swagger and Local Swagger button pair in `api-docs.ts` (on the dev stack a static page in `public/api-docs/` plus an nginx route for its OpenAPI document).

## Documentation

Start from `docs/INDEX.md`: it says which file answers which question, so read one file, not the whole README.
When behavior, routes, services or setup change, update the matching file in the same commit (the table at the end of
`docs/INDEX.md` lists which): `docs/code-map.md` for any route, service or endpoint, `docs/screens.md` for what a
screen does, `README.md` Quick start for commands and URLs, and for architecture or data-flow changes also
`docs/architecture.md` (what runs today, with Mermaid diagrams) and `docs/architecture-decisions.md` (a new row at the end).
