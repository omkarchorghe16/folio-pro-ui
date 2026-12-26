# WealthPilot — Application Architecture and Implementation Plan

> **Status:** Architecture baseline plus a record of what is built (updated 2026-11-29). Sections 1–9 are the target plan; section 0 describes the current implementation, which differs from the plan in places.  
> **Scope:** Angular personal wealth-management application with a Java service and relational database.  
> **Principle:** Begin as a modular monolith. Keep domain boundaries explicit; split services only when scale or team ownership justifies it.

## 0. What is built today

The dashboard, the Portfolio page, the watchlists, the Sectors page, the IPO page, the ETF page, the Crypto page and the Mutual Funds page are connected to backends. Every screen now uses a backend; the mock `wealth.service.ts` was removed when Settings became real.

```mermaid
flowchart LR
    Browser[Angular UI :4200\n/dashboard · /watchlists/us · /watchlists/india] -->|/api/v1/* direct, CORS| Inv[folio-portfolio-api :8081\nwatchlists · favorites · CSV import · column prefs\nportfolio entries · stock holdings]
    Browser -->|/api/market via ng serve proxy| News[folio-market-feed-svc :8082\nFMP · Tapetide · Upstox · news digests]
    Inv -->|Flyway-managed tables| DB[(PostgreSQL folio_pro)]
    News -->|Hibernate ddl-auto tables, cached provider JSON| DB
    News -->|HTTPS, keys server-side| Providers[FMP · Tapetide · Upstox · Finnhub · NewsAPI · Alpha Vantage]
```

In containers (Docker Compose on :8080, Docker Desktop Kubernetes on :8090) the UI image's nginx replaces the dev
proxy: it serves the Angular build and forwards `/api/v1/*` to folio-portfolio-api and every other `/api/*` path to
folio-market-feed-svc, so the browser uses one origin and needs no CORS. PostgreSQL stays on the Mac host.

```mermaid
flowchart LR
    Browser -->|one origin| Nginx[folio-pro-ui nginx\nAngular build]
    Nginx -->|/api/v1/*| Inv2[folio-pro-api]
    Nginx -->|other /api/*| News2[folio-market-feed-svc]
    Inv2 --> DB2[(folio_pro on the Mac\nhost.docker.internal:5432)]
    News2 --> DB2
```

| Area | Plan (sections below) | Built |
|---|---|---|
| Backend shape | One Java modular monolith | Two Spring Boot services sharing one database: `folio-portfolio-api` (watchlists, portfolios) and `folio-market-feed-svc` (market data, news digests) |
| Watchlist schema | `watchlist` + `watchlist_item` referencing `instrument`, UUID keys | Split by market: `watchlists_usa` / `watchlists_india` and `watchlist_items_usa` / `watchlist_items_india`; numeric IDs from one shared sequence; `user_id` and `is_favorite` on both watchlist tables; items store symbol and name only (no instrument table) |
| Monthly portfolio | Ledger transactions, derived holdings | `portfolio_entries_usa` / `portfolio_entries_india`: one hand-entered row per user, month and asset type (invested, current value) with fixed country and currency. Totals, allocation and monthly return are calculated by the API, not stored. Users can rename the 11 default asset types and add their own (`portfolio_asset_types_usa` / `portfolio_asset_types_india`, V11); entries refer to a fixed code. One asset type has many sub asset types (`portfolio_sub_asset_types_usa` / `portfolio_sub_asset_types_india`, V12) through a foreign key that includes `user_id`; an entry may refer to one. Types are hidden (`is_hidden`, V13), never deleted, so past months keep them. The dashboard shows no month or year picker and always saves the current calendar month |
| Stock holdings | Derived from ledger transactions | `stock_holdings_usa` / `stock_holdings_india`: symbol, quantity, average cost. The UI joins them with prices by symbol (`fmp_stock_profiles`) or symbol and exchange (`upstox_stock_quotes`) through the existing 8082 endpoints; no foreign keys to those tables |
| User preferences | — | `watchlist_column_preferences` (columns and order per user), shared by both watchlist pages |
| Market data | Provider adapter inside the monolith, values carry source/asOf | `folio-market-feed-svc` saves provider data in PostgreSQL, merges it per symbol (`POST /api/market/us`, `/api/market/india`) with source and time on each value, and refreshes stale symbols in the background. The UI maps the merged rows to columns. Market cap is not stored with watchlist items, so sorting by it happens in the UI |
| Identity | Authentication before personal data | Sign in and registration are real (folio-accounts-api, 8083: hashed passwords, RS256 access token, rotating refresh token, kept in `sessionStorage`). folio-portfolio-api checks it too (public key from folio-accounts-api's JWKS) and answers only for the account in the token, so each user has their own watchlists, holdings and portfolio and the admin (account 1) keeps everything stored before sign in. folio-market-feed-svc does not check it: its AI analyses and market data are shared by every user |
| Deployment | — | Local only: `npm start` plus two Spring Boot processes, or the same three services as containers through `compose.yaml` or Docker Desktop Kubernetes (`scripts/deploy-local-k8s.sh`, namespace `dev`), with nginx in the UI image routing API paths. No registry, shared database or ingress for a remote cluster yet |
| Sector research | Research module in the monolith | folio-market-feed-svc keeps separate US and India sector tables and one analysis per sector and provider (Gemini, Groq free tiers) as checked JSON; generation runs in the background and the UI polls. The UI draws charts and diagrams from the data; no AI-written HTML is saved or shown. Each user's favorite sectors are in folio-portfolio-api (`favorite_sectors_usa` / `favorite_sectors_india`, V16), without a foreign key to the other service's tables |
| Mutual funds | — | folio-market-feed-svc syncs Groww's internal API into its `mf_*` tables (list daily, details weekly, one call a second, no retry on 429) and serves `/api/mutual-funds`; favorites and order per user in folio-portfolio-api (`mutual_fund_*`, V23) |
| Watchlist ordering | — | API lists favorites first, then by ID; the UI sorts stocks by market cap (largest first) by default |

## 1. Goals and guardrails

- Deliver portfolio tracking, market research, IPO screening, crypto/instrument views, and watchlists incrementally.
- Keep business rules, authorization, persistence, and financial calculations on the backend; Angular is a presentation client.
- Use transaction records as the source of truth for holdings. Derive holdings and performance rather than editing a cached position as if it were a trade.
- Keep provider-specific market-data code behind an adapter. Record source and observation time, and represent stale or missing data explicitly.
- Start with read-only tracking and research. This plan does **not** include trade execution, custody, or brokerage integrations.
- Treat analysis as informational, not investment advice. Do not describe sample, delayed, or unavailable data as live.

## 2. System context and component architecture

```mermaid
flowchart LR
    User[End user] --> Browser[Browser]
    Browser --> Angular[Angular SPA\nDashboard · Portfolio · Stocks · IPO · Crypto · Mutual Funds · Watchlists · Profile]
    Angular --> ApiClient[Typed API services\nHTTP interceptors · DTOs · error mapping]
    ApiClient -->|HTTPS / JSON, /api/v1| Api[Java REST API]

    subgraph Backend[Java application — modular monolith]
      Api --> Auth[Identity & access boundary]
      Api --> Portfolio[Portfolio & transaction module]
      Api --> Instruments[Instrument catalog module]
      Api --> Watchlist[Watchlist module]
      Api --> Research[IPO screening & analysis module]
      Portfolio --> Calculations[Holdings & performance calculations]
      Research --> Calculations
      Instruments --> MarketAdapter[Market-data provider adapter]
      Portfolio --> Repositories[Persistence repositories]
      Instruments --> Repositories
      Watchlist --> Repositories
      Research --> Repositories
      Calculations --> Repositories
    end

    Repositories --> DB[(PostgreSQL)]
    MarketAdapter -->|HTTPS; credentials held server-side| Provider[External market-data provider\nwhen selected]
    Provider -->|prices · reference data · IPO data| MarketAdapter
```

### Responsibilities

| Component | Responsibility |
|---|---|
| Angular feature areas | Screens, forms, navigation, client-side presentation and input feedback. No financial authority or provider secrets. |
| Typed API services | Encapsulate HTTP calls and map API DTOs to UI models. Start with mock adapters if backend endpoints are not ready. |
| Java REST/API layer | Versioned contracts, authentication integration, authorization, validation, and consistent error responses. |
| Domain modules | Enforce ownership and business rules for profile, portfolios, transactions, instruments, watchlists, and research. |
| Calculation layer | Derive holdings and returns from ledger entries and prices according to documented calculation policies. |
| Provider adapter | Normalize external provider data, handle timeouts/rate limits, and carry source and freshness metadata into the domain. |
| PostgreSQL | Durable user, portfolio, ledger, reference, and analysis data. Schema changes are applied through versioned migrations. |

## 3. Key request and data flows

### 3.1 Record a portfolio transaction and refresh holdings

```mermaid
sequenceDiagram
    actor User
    participant UI as Angular portfolio UI
    participant API as Java REST API
    participant Auth as Authentication/authorization
    participant Domain as Portfolio & ledger module
    participant DB as PostgreSQL
    participant Calc as Holdings calculator

    User->>UI: Submit transaction
    UI->>API: POST /api/v1/portfolios/{id}/transactions
    API->>Auth: Resolve user and authorize portfolio access
    Auth-->>API: Authorized user context
    API->>Domain: Validate type, dates, currency, quantities, ownership
    Domain->>DB: Persist ledger transaction
    DB-->>Domain: Stored transaction
    Domain->>Calc: Recalculate derived holdings / summary
    Calc->>DB: Read ledger and eligible prices
    DB-->>Calc: Transactions and price observations
    Calc-->>API: Holdings and calculation timestamp
    API-->>UI: Transaction result + refreshed summary
    UI-->>User: Show success, values, currency, and as-of metadata
```

Reject invalid input with actionable field errors. Never trust a client-supplied user ID to establish ownership. Corrections to completed financial records should be auditable (for example, reversal/correction entries) rather than silent mutation.

### 3.2 Market-data and research flow

```mermaid
flowchart LR
    UI[Angular research screen] -->|GET /api/v1/instruments or /prices| API[Java API]
    API --> Auth[Authorize user / validate query]
    Auth --> Domain[Instrument & research modules]
    Domain --> Cache[(Optional cache in a later phase)]
    Domain --> Adapter[Provider adapter]
    Adapter --> Provider[Selected provider]
    Provider --> Adapter
    Adapter --> Normalize[Normalize values, currency, source, observedAt, status]
    Normalize --> Store[(Persist market observation when policy requires)]
    Store --> Domain
    Domain --> API
    API --> UI
    UI --> Label[Display source and data freshness]
```

A provider outage or absent observation must not silently become a zero price. Define whether each endpoint returns stored last-known data, an unavailable status, or an explicit error. Any last-known value must include its `asOf` time and freshness status.

## 4. Domain model and initial relational schema

Use UUID primary keys, UTC timestamps, ISO currency codes, and `NUMERIC`/decimal types for financial quantities and amounts (never binary floating point). Add foreign keys, `NOT NULL` constraints where applicable, and indexes based on actual query patterns. The schema below is a conceptual baseline; choose exact precision, scale, enum strategy, and deletion policy during migrations.

```mermaid
erDiagram
    APP_USER ||--|| USER_PROFILE : has
    APP_USER ||--o{ PORTFOLIO : owns
    PORTFOLIO ||--o{ INVESTMENT_TRANSACTION : records
    INSTRUMENT o|--o{ INVESTMENT_TRANSACTION : referenced_by
    APP_USER ||--o{ WATCHLIST : owns
    WATCHLIST ||--o{ WATCHLIST_ITEM : contains
    INSTRUMENT ||--o{ WATCHLIST_ITEM : listed_in
    INSTRUMENT ||--o{ MARKET_PRICE : priced_by
    INSTRUMENT o|--o{ IPO_OFFERING : associated_with
    APP_USER ||--o{ ANALYSIS_RUN : requests
```

| Entity/table | Initial fields and constraints |
|---|---|
| `app_user` | `id`, normalized unique `email`, `status`, `created_at`. Authentication credential storage/integration is a security design decision; never store credentials in the Angular app. |
| `user_profile` | `user_id` (PK/FK), `display_name`, `locale`, `timezone`, `preferred_currency`. |
| `portfolio` | `id`, `user_id` (FK), `name`, `base_currency`, `created_at`, nullable `archived_at`. Scope all reads and writes by the authenticated owner. |
| `instrument` | `id`, `symbol`, `name`, `asset_type`, `exchange`, `currency`, `country`, `provider_symbol`, `active`. Define symbol/exchange uniqueness and provider mapping rules. |
| `investment_transaction` | `id`, `portfolio_id` (FK), nullable `instrument_id` (FK for cash-only entries), `type`, `trade_date`, `quantity`, `unit_price`, `fee`, `currency`, `cash_amount`, `notes`, `created_at`. Validate required fields by transaction type. |
| `watchlist` | `id`, `user_id` (FK), `name`, `created_at`. |
| `watchlist_item` | `watchlist_id` (FK), `instrument_id` (FK), `added_at`; unique (`watchlist_id`, `instrument_id`). |
| `market_price` | `id`, `instrument_id` (FK), `price`, `currency`, `observed_at`, `source`, `data_status`. Index (`instrument_id`, `observed_at`). Never overwrite provenance. |
| `ipo_offering` | `id`, nullable `instrument_id` (FK), `company_name`, `exchange`, `expected_date`, `price_low`, `price_high`, `status`, `source`, `updated_at`. Record source/freshness and allow unconfirmed fields. |
| `analysis_run` | `id`, `user_id` (FK), `analysis_type`, `inputs_json`, `result_json`, `data_as_of`, `created_at`. Store criteria and relevant data timestamp to make outputs interpretable. |

### Data integrity and calculation policies

- Store money, quantities, unit prices, and fees using explicit decimal precision and currency. Do not add unlike currencies without an explicit FX conversion rule.
- Keep original transaction facts immutable after posting where feasible. Model corrections with an auditable reversal or correction record and retain actor/time metadata where appropriate.
- Derive a position from transactions. Any cached/materialized summary is disposable and rebuildable from the ledger and price observations.
- Distinguish trade date from record/creation time. Decide how time zones, market close, and non-trading days affect valuation.
- Persist provider/source, observed time, currency, and quality/freshness status with external observations.
- Enforce foreign keys and user ownership in backend logic; test that one user's IDs cannot expose another user's data.

## 5. Initial API contract map

All routes are versioned under `/api/v1`. Use JSON DTOs, consistent validation/error envelopes, pagination for collections, and explicit currency/source/`asOf` metadata. Exact HTTP methods and payloads should be captured in an OpenAPI contract before frontend/backend integration.

| Area | Initial routes |
|---|---|
| Profile | `GET /profile`, `PUT /profile` |
| Portfolios | `GET /portfolios`, `POST /portfolios`, `GET /portfolios/{portfolioId}`, `PATCH /portfolios/{portfolioId}` |
| Ledger | `GET /portfolios/{portfolioId}/transactions`, `POST /portfolios/{portfolioId}/transactions`; correction behavior to be specified explicitly |
| Derived views | `GET /portfolios/{portfolioId}/holdings`, `GET /portfolios/{portfolioId}/summary` |
| Instruments | `GET /instruments?query=...`, `GET /instruments/{instrumentId}`, `GET /instruments/{instrumentId}/prices` |
| Watchlists | `GET /watchlists`, `POST /watchlists`, `POST /watchlists/{watchlistId}/items`, `DELETE /watchlists/{watchlistId}/items/{instrumentId}` |
| IPO research | `GET /ipos` with filters and pagination; provider-backed data availability is a later decision |
| Analysis | `POST /analysis` with a defined type and validated inputs; response identifies assumptions and data timestamp |

Use stable API error codes and a predictable shape, for example: `code`, `message`, optional `fieldErrors`, and `requestId`. Do not expose stack traces or provider credentials to clients.

## 6. Frontend and backend organization

Both sides are organized by feature. The file rules are in each repository's `.github/instructions/`.

### Angular

```text
src/app/
  core/<area>/      # services and models: watchlists, market, portfolio, sectors, etf, crypto, ipo, mutual-funds, admin, http
  features/<page>/  # a routed page: component, store (data and saves), pure helpers, child components
  shared/
    components/     # shell, auth shell, reusable controls
    state/          # logic used by more than one page: favorites and ordering, row dragging, save queue
    utils/          # pure functions
src/styles/         # global styles, one file per area
```

A component holds view state and what the user does. A page with its own data keeps it, and the saving of it, in a
store provided by that component; rules that need no Angular are plain TypeScript. State stays local to its page.
HTTP access is only in the typed services of `core/`.

### Java services

One package per feature, each with its controllers, services, entities, repositories and DTOs; shared code in `common/`.

```text
folio-portfolio-api  com.foliopro.api
  watchlist/ portfolio/ holding/ sector/ etf/ crypto/ ipo/ mutualfund/ common/

folio-market-feed-svc  com.stocknews
  stock/ etf/ crypto/ ipo/ mutualfund/ research/ sector/ prompt/ ai/ digest/ common/
  marketdata/us/{finnhub,fmp,yahoo,alphavantage,nasdaq,market}  marketdata/india/{tapetide,upstox,nse,groww,market}
```

Keep controllers thin, with validation and use-case coordination in services and business rules testable without HTTP
or a database. The portfolio API's schema is changed by Flyway migrations; the market feed service's tables by
Hibernate.

## 7. Security, reliability, and operations baseline

- Use HTTPS outside local development; keep secrets in the server-side secret/configuration system, not source control or Angular bundles.
- Integrate a suitable authentication provider/flow before exposing personal data. Enforce authorization on every object-level operation.
- Validate and bound user inputs; rate-limit sensitive or expensive endpoints as appropriate. Avoid logging credentials, tokens, or unnecessary financial details.
- Add database backups and a restore test before relying on persisted user records. Define retention/deletion requirements and audit needs.
- Add health/readiness endpoints, structured logs with request IDs, metrics, and monitoring for API and provider failures.
- Make provider calls time-bounded and handle rate limits/outages. A provider adapter should support contract tests and a deterministic stub for local development.
- Test financial calculations with decimal arithmetic, boundary cases, and fixed test fixtures. Avoid asserting performance results without agreed calculation definitions.

## 8. Implementation phases and acceptance checkpoints

1. **Agree on product and data policies** — transaction types, cost basis, returns, FX, provider, freshness, authentication approach, privacy/retention, and MVP scope. Record decisions below.
2. **Backend foundation** — confirm Java framework/build conventions, create migrations, health/error conventions, API contract, and test baseline.
3. **Ledger MVP** — portfolios, transaction recording/listing, ownership enforcement, and derived holdings. Test validation, reversals/corrections, decimal calculations, and cross-user access denial.
4. **Angular API integration** — typed API services and loading/empty/error states; replace mock data incrementally while preserving a mock adapter for development.
5. **Instrument catalog and watchlists** — search and organization of instruments; support unavailable data explicitly.
6. **Market data and research** — choose provider and licensing, implement adapter and provenance/freshness, then IPO screening and analysis with visible assumptions.
7. **Production readiness** — auth and security review, backup/restore test, monitoring, rate limits, privacy requirements, and documented operational procedures.

A phase is complete only when its API behavior is documented, authorization is tested, errors/loading/empty states are handled, and any displayed financial values carry the required currency and data timing context.

## 9. Decisions to resolve before production calculations

- Which transaction types ship first (buy, sell, dividend, fee, deposit, withdrawal, split, transfer)?
- Which cost-basis method is required (for example, FIFO or average cost), and how are corrections and corporate actions represented?
- Are returns time-weighted, money-weighted, or both? How are deposits/withdrawals treated?
- Which FX source and timestamp convention apply to multi-currency valuation?
- Which market-data/IPO provider is licensed and available? What do freshness tiers and outage behavior mean?
- What is the authentication model, user deletion/retention policy, and audit requirement?
- Is analysis limited to user-entered holdings and public information, and what disclosures are required?

Until these are decided, label relevant functionality as prototype/sample and avoid claiming authoritative live valuation or investment recommendations.

## 10. Decision log

| Date | Decision | Status / owner |
|---|---|---|
| 2026-11-08 | Start with an Angular SPA and Java modular monolith, backed by PostgreSQL; keep provider integration behind an adapter. | Baseline proposal; validate with project owner |
| 2026-11-08 | Ledger transactions are the source of truth; holdings are derived. | Baseline proposal; calculation policies still open |
| 2026-11-08 | Initial scope excludes order execution and brokerage custody. | Baseline proposal |
| 2026-11-14 | Watchlists stored in separate USA and India tables; `user_id` hardcoded to 1 until authentication exists. | Implemented (folio-portfolio-api V2–V6) |
| 2026-11-14 | US and India watchlists are separate routes (`/watchlists/us`, `/watchlists/india`) sharing one component. | Implemented |
| 2026-11-14 | Market data comes from `folio-market-feed-svc` (FMP for US, Tapetide for India), reached through the Angular dev proxy. | Implemented; production routing still open |
| 2026-11-15 | Favorite watchlists persisted in `is_favorite` and listed first by the API. | Implemented (V7) |
| 2026-11-15 | Legacy `/api/v1/preferences` and `user_preferences` removed in favour of column preferences and `is_favorite`. | Implemented (V8) |
| 2026-11-15 | Default market-cap sort done in the UI, not the API, because the watchlist service has no market data. | Implemented; backend sort available as a best-effort option |
| 2026-11-22 | India page uses Upstox quotes as the price fallback; folio-market-feed-svc pauses Tapetide after quota or plan-expired answers and serves saved fundamentals. No other configured provider covers Indian fundamentals on its current plan (FMP 402, Finnhub 403, Alpha Vantage premium-only). | Implemented |
| 2026-11-23 | Dashboard uses hand-entered monthly snapshots per asset type plus current stock holdings, in separate USA and India tables, instead of the planned ledger. Holdings are valued in the UI from existing price endpoints and kept out of net worth to avoid double counting. | Implemented (V9–V10); realized profit not tracked |
| 2026-11-24 | Month and year removed from the dashboard (pickers, labels, table column). Monthly snapshots stay in the API and database; the UI always edits the current calendar month. | Implemented |
| 2026-11-24 | Holdings store the sector as a name (`stock_holdings_*`.`sector`, V14) picked from a separate list per country in folio-market-feed-svc's `sectors` (`is_us`, `is_india`), seeded from FMP profiles, India watchlists and Tapetide profiles. No foreign key, so renaming a sector does not change saved holdings. | Implemented |
| 2026-11-28 | Containers: the UI image serves the Angular build with nginx, which routes `/api/v1/*` to folio-portfolio-api and other `/api/*` paths to folio-market-feed-svc. One Compose file and one Kubernetes deploy script in this repository run all three services; each backend keeps its own Dockerfile, compose file, manifests and secrets. `ng serve` still uses `proxy.conf.json` and the direct 8081 calls. | Implemented for Docker Desktop; remote dev cluster still open |
| 2026-11-29 | Finnhub becomes the first source of US prices and ratios (60 calls a minute against FMP's 250 a day); FMP profiles are reused for 21 days for company details, so US volume can be that old. Supersedes the fallback order below. | Implemented |
| 2026-11-29 | Finnhub is the US fallback when FMP cannot update a symbol (daily limit or failure), merged in the UI one symbol at a time; folio-market-feed-svc stops calling a provider after its limit error and answers an empty list instead of FMP 429. Watchlist routes are loaded on demand. | Implemented |
| 2026-11-29 | Upstox fundamentals fill in for Tapetide on the India page: merged in the UI (newer Upstox ratios over saved Tapetide values, source and date shown), stored separately. folio-market-feed-svc stops calling a provider after a limit error. Supersedes the 2026-11-22 note that no provider covers Indian fundamentals. | Implemented |
| 2026-11-29 | Favorite stocks are saved in `watchlist_items_*.is_favorite` for every list of the market, replacing browser storage. Watchlist logic moved into tested modules; unit tests run with Vitest in CI; the UI deploy checks both backends through nginx. | Implemented |
| 2026-11-29 | US market data is merged in folio-market-feed-svc (`POST /api/market/us`): saved values with source and time, stale ones refreshed in the background. Dashboard holdings and both watchlists use `/api/market/us` and `/api/market/india`; the UI merges no providers. | Implemented |
| 2026-11-29 | Sector research uses the free tiers of Gemini, then Groq, without live web search; analyses are saved as structured JSON per market, sector and provider and drawn by the app (no AI-written HTML). Industry-level analysis comes after sectors. | Agreed with project owner |
| 2026-12-06 | The IPO page uses the Finnhub IPO calendar (US) and Upstox IPO lists and details (India) through `/api/ipo` in folio-market-feed-svc, reusing the keys already configured and caching answers for 15 minutes. | Implemented |
| 2026-12-06 | AI analysis of an IPO reuses the sector analysis machinery (Gemini then Groq, the same limits and background worker) with its own editable prompt file, schema and table `ipo_analyses`, and is requested by the user, never when an IPO is opened. | Agreed with project owner |
| 2026-12-06 | IPO favorites and the order of the IPO list are saved per user and market in folio-portfolio-api (`favorite_ipos`, `ipo_orders`, V19) by the IPO's text id, in one table for both markets and without a foreign key to the data providers' lists. The IPO analysis reads aloud with the Sectors audio component. | Agreed with project owner |
| 2026-12-06 | The ETF page (`/etfs`) keeps ETF types, ETFs, their order and favorites in its own tables (`etf_categories`, `etf_funds`, `etf_category_members`, `etf_favorites`, V20) in folio-portfolio-api, apart from the watchlist and research tables, with an add-only CSV import of the owner's "ETFs by Type" files (type names in the first row, symbols below) and an export in the same layout. Types and order are shared by all users; favorites are per user. | Agreed with project owner |
| 2026-12-06 | Clicking an ETF type shows its AI analysis, built on the IPO analysis machinery (Gemini and Groq, same limits and worker) with an editable prompt file and table `etf_type_analyses` in folio-market-feed-svc, saved by type name because the types live in folio-portfolio-api. The answer is two requests (main sections by every provider, the rest by Gemini only) so Groq's free token limit is respected. | Agreed with project owner |
| 2026-12-06 | ETF types can be favorites per user (`etf_category_favorites`, V21, ON DELETE CASCADE) like ETFs, and import and export buttons are icon-only with a tooltip and an accessible name, on the ETF and watchlists pages. | Agreed with project owner |
| 2026-12-12 | The All portfolios tables, Stocks & ETFs by sector and the US and India stocks & ETFs tables moved from the dashboard to the Portfolio page (`/portfolio`, replacing its mock content); the dashboard keeps the summary cards and Portfolio allocation. The growth charts are hidden for now (`portfolio-growth-chart.component.ts` kept). | Agreed with project owner |
| 2026-12-12 | Clicking an ETF on the ETF page shows its AI analysis (Gemini or Groq, with Listen), built like the crypto analysis in folio-market-feed-svc (`/api/etfs/{us\|india}/analysis`, table `etf_fund_analyses`, editable prompt `etf-analysis-prompt.txt`), saved by market and ticker because the ETFs live in folio-portfolio-api. | Agreed with project owner |
| 2026-12-13 | A Mutual Funds page (`/mutual-funds`, India) shows every fund Groww lists. folio-market-feed-svc copies Groww's internal API (list, then each fund's page and its Regular plan, about one call a second, behind a `MutualFundSource` interface) into its own `mf_*` tables in the shared PostgreSQL `public` schema and serves `/api/mutual-funds`; the browser never calls Groww. A Groww 429 is never retried: the sync stops, and no sync may start until the pause ends, which the page explains. Favorites and order are per user in folio-portfolio-api (`mutual_fund_*`, V23). Category and fund AI analyses reuse the ETF analysis machinery (table `mf_analyses`, two editable prompts) and give the model the fund's saved figures as facts. Groww's list only has Direct Growth plans; Regular plans come from each fund's page; IDCW plans are not available. | Agreed with project owner |
| 2026-12-13 | The US and India watchlists' Company description column has an AI button that opens a stock's AI analysis in a popup (`/api/stocks/{us\|india}/analysis` in folio-market-feed-svc, editable prompt `stock-analysis-prompt.txt`, given the ticker, company name, country, sector and industry). Analyses are saved in table `stock_ai_analyses`, one row per market, upper-case ticker and provider, keyed by ticker rather than a foreign key to a watchlist row, because the same stock can be in several watchlists and the watchlists live in folio-portfolio-api. Opening the popup never calls an AI when an analysis is saved; it shows its last-updated date, and a provider is asked only when none is saved or the user chooses Fetch new. | Agreed with project owner |
| 2026-12-13 | The three repositories are organized by feature. The Java services have one package per feature with shared code in `common/`; the Angular app groups `core/` by area, and large pages are split into a store, pure rule files and child components, with logic used by several pages in `shared/state/`. URLs, tables and screen behavior did not change. |
| 2026-12-13 | The US and India watchlists list ETFs after stocks under every column sort, and an ETF row's AI button opens the ETFs page's analysis in a popup (`/api/etfs/{us\|india}/analysis`, table `etf_fund_analyses`), so one saved analysis serves both pages. As on stock rows, a provider is asked only when nothing is saved or the user chooses one or Fetch new. | Agreed with project owner |
| 2026-12-13 | Sector, ETF type and single-ETF analyses list their stocks by large, mid and small cap with weight and fundamentals (up to 10 of each), estimated by the AI. Only Gemini writes the table (a fourth request for a sector, a third for an ETF type, the same request for a single ETF), because Groq's free plan has no room. Analysis cards flow in columns and long lists scroll inside their card. | Agreed with project owner |
| 2026-12-13 | AI analyses (Gemini and Groq) are written in parallel, each on its own virtual thread, with at most 4 Gemini and 1 Groq request at once. Gemini answers are streamed: while writing, the API returns what is complete so far (model `still writing`, no `generatedAt`) and the pages, polling every 1.5 seconds, show it. Drafts stay in memory; only complete answers are saved. Groq cannot stream structured output, so its answer appears when complete. | Implemented |
| 2026-12-13 | The top bar's search finds US and NSE stocks in the Nasdaq Trader and NSE symbol lists (no new endpoint) and opens `/stock/{us\|india}/{symbol}`: the values saved for the stock, the watchlists that hold it and the watchlists' own AI stock analysis (`stock_ai_analyses`), read from the database first; a provider is asked only when none is saved. No new tables. | Agreed with project owner |
| 2026-12-19 | Page access by role is saved with a Submit button, not per click: the table keeps the admin's ticks on screen and Submit sends only the changed flags in one transaction (`PUT /api/v1/admin/features`, folio-accounts-api), so a flag is updated only when the admin changed it and a failed save changes nothing. The two single-cell endpoints stay in the service but the web app no longer calls them. In containers the market feed and accounts Swagger are static pages (`public/api-docs/`) because only port 8090 is published. |
| 2026-12-19 | Start page is fixed: Admin for an admin, Dashboard for everyone else, after every sign in and on every signed-in visit to `/` or `/login`; the Settings start-page choice was removed (an old saved `startPage` is kept but ignored). The Admin page also has the folio-accounts-api Swagger card (Dev Swagger on the dev stack and Local Swagger on the service's own port, both buttons on each card; `environment.devDocsBaseUrl`; on the dev stack the market feed and accounts Swagger are static pages, because only port 8090 is published), the lists of endpoints of the three backends the web app does not call (`core/admin/api-coverage.ts`) and the **Architecture diagram** button (`public/architecture/index.html`, hand-written HTML and SVG with no libraries, so it works offline). Every feature change must update that page and the endpoint list (`project.instructions.md`). |
| 2026-12-19 | Admin page is admin-only (`adminGuard`, Admin link hidden otherwise) and has an Admin accounts section (list, add, set password: folio-accounts-api `/api/v1/admin/admins`). The prompt editor and job buttons still call folio-market-feed-svc: moving them is not done because they need that service's prompt files and sync jobs, and it does not check tokens yet. |
| 2026-12-18 | Real sign in and registration (`core/auth/`, new `folio-accounts-api` on 8083). `AuthService` keeps the session in `sessionStorage`, `authGuard` protects every route but `/login` and `/register`, `authInterceptor` adds the token only to 8083 `/accounts` and `/admin` calls. nginx routes `/api/v1/auth`, `registration`, `accounts` and `admin` to 8083 ahead of the portfolio rule (`ACCOUNTS_API_URL`); the dev server calls 8083 directly (CORS). The register page is loaded on demand because it brings Angular Forms. |
| 2026-12-18 | The Stock screener page (`/stocks`) lost its mock content. Drop-down filters (market, sector, industry, size, P/E, ROE, debt ratio, dividend yield, revenue growth, profit margin) and a search box ask Gemini or Groq (`POST /api/screener`, table `screener_results`, editable prompt `screener-prompt.txt`) for up to 15 matching stocks; saved lists of the same filters show first (`POST /api/screener/saved`) and a provider is called only on a button press. A database screen (from saved market values) is a later option. |
| 2026-12-19 | Profile page is real (`/profile`, loaded on demand): details, edit form, password change, all from folio-accounts-api `/api/v1/accounts/me`. Every sign in is a session (table `sessions`) and the access token carries its id, so signing out, ending a sign-in or changing the password stops a token at once; the interceptor sends a 401 to `/login`. The log of sign-ins and sign-outs (`login_activity`) is read on the Admin page (the profile page no longer shows it). Email change, password reset and log retention are not built yet. |
| 2026-12-19 | The admin can switch each menu page on or off for every user (`feature_flags` in folio-accounts-api, `/api/v1/accounts/features`, `/api/v1/admin/features/{key}`). The web app hides off pages and redirects direct visits; it hides only, since the data services do not check tokens yet. The Admin page links to separate pages for Admin accounts and Sign-in activity, and Sign out moved to the bottom of the side menu. |
| 2026-12-19 | Data is per user. The web app sends the signed-in account id as the user ID and the token to folio-portfolio-api, which verifies it (RS256, JWKS of folio-accounts-api) and refuses another user's data (403, or 404 for a watchlist found by id); an admin may read others. Existing data stays with the admin (account 1); new users start empty. Watchlist `user_id` lost its default of 1 (V10). One database (`folio_pro`) still holds every schema: `public` for the data services, `accounts` for folio-accounts-api. Calls without a token are still answered (`ALLOW_ANONYMOUS`) for the iOS app until it signs in. The AI analyses and market data stay shared. |
| 2026-12-19 | Settings are real and saved per account (`account_preferences` in folio-accounts-api, `/api/v1/accounts/me/preferences`), not in the browser, so they follow the person to every device: the start page (a `feature_flags` key), the market the Sectors, IPO and ETF pages open on, and whether Dashboard and Portfolio hide amounts at first. `authGuard` loads them once per sign in; the sign in page reads them to choose where to go. |
| 2026-12-19 | Display settings are applied in one place. `displayFormats` (`core/preferences/display-format.ts`) holds the chosen date and number format as signals that `PreferencesService` keeps current, so the pure formatting helpers (dashboard, IPO, mutual funds, watchlists, holdings) and the `appDate` and `appNumber` pipes read them without being given a service; use those, never `DatePipe`, `DecimalPipe` or a fixed locale, for a date or a grouped number. Compact tables are the body class `compact-tables` (`styles/_compact.scss`, loaded last). The AI provider setting decides the first tab of an analysis and what a first request asks for (Gemini keeps its Groq fallback). An account is deleted softly (`status` DELETED, data kept); there is no screen for it. Planned later work is in `docs/long-term-todo.md`. |
| 2026-12-19 | Page access is per role (`role_feature_access` in folio-accounts-api; `GET /api/v1/accounts/features` answers for the caller's role, admin matrix at `/api/v1/admin/features`). The Admin page lost its page switches and its logs section: they moved to `/admin/access` (matrix of pages by Admins/Users) and `/admin/logs`. The top menu has no Admin link; the side menu has Admin, Logs, then Sign out. |
| 2026-12-19 | Dark is the default theme and light is a choice, saved per account (`theme` in `account_preferences`, V10) and set from the Settings page or the sun and moon button in the top bar. Every color of the app is a CSS variable `--c-<hex>` defined twice in `styles/_theme.scss` (dark = the original colors, light under `:root[data-theme='light']`), so a page never writes a hex color of its own; `PreferencesService` puts `data-theme` on `<html>` and keeps the last theme in `localStorage` so `index.html` can set it before the first paint (no dark flash for a light user, and the sign in page keeps the theme of the last visit). Left alone on purpose: white on colored buttons and logo tiles, the chart palette, the QR code and the print styles. |
| 2026-12-19 | The product copy has one source. `BRAND` in `core/site/site-info.ts` (headline, intro, four points) feeds the sign in page's left side and the About page, so they cannot disagree; `docs/brand-and-content.md` records the positioning (AI research for long-term investors in stocks and ETFs) and what may be claimed. The sign in page shows an illustration of an analysis card, labelled as one, instead of a real company or numbers. The sign in page is loaded on demand (the extra copy and illustration would have pushed the first download over the 500 kB budget). Technical analysis is not claimed until it is built (it is in `docs/long-term-todo.md`). The browser tab and auth shell now say Folio Pro, not the old name WealthPilot. |
| 2026-12-19 | The top bar's round button shows the first letter of the signed-in person's first name (`UserInitial` in `core/auth`, read once per account from `GET /api/v1/accounts/me`; a bullet until it is known). The two watchlist links are one **Watchlists** menu with US and India when both pages are enabled for the role (a single link when only one is); the pages and routes are unchanged. |
| 2026-12-19 | Account recovery uses emailed one-time links and three public pages (`/forgot-password`, `/reset-password`, `/confirm-email`) that sit outside `authGuard`. `RecoveryService` calls `/api/v1/auth/*` (no token is added); the email change is requested from the Profile page with `ProfileService.requestEmailChange`. Until the accounts service has SMTP settings its emails are written to its log. |
| 2026-12-19 | The fundamentals scorecard and the size badge of peers are two shared components (`fundamentals-card`, `scale-badge`) read by the stock and ETF analysis; both models keep the new fields optional so an analysis saved earlier still opens. |
| 2026-12-19 | `watchlists.component.ts` keeps the page's state and its HTTP callbacks; the rules that need no state moved into `etf-symbols.ts` (what is an ETF), `column-keys.ts`, `watchlist-lists.ts` (list changes), `analysis-subject.ts` and `watchlist-messages.ts` (texts), each with a spec. |
| 2026-12-19 | Money on the Dashboard is always whole dollars and rupees (`formatMoney` in `features/dashboard/dashboard-format.ts`); a gain or loss that rounds to zero shows as 0 with no sign. Percentages, quantities and the watchlist and stock pages keep their decimals. |
| 2026-12-19 | Add an admin is a popup without a password: folio-accounts-api emails the new admin a 24-hour link (an `ADMIN_INVITE` token, the same one-time token table as password reset) to choose their own password. Page access has a switch per role and market (`us_enabled`, `india_enabled` on `role_feature_access`); `FeatureFlagsService.isEnabled` is false when every market of a page is off, and `allowsMarket` / `pickMarket` choose what a page shows. The add-to-watchlist popup closes after a fully successful add, and popups whose button used to be disabled for no visible reason (add to watchlist, add stocks, create watchlist, prompt editor) now stay enabled and say what is missing. |
| 2026-12-19 | Role-based buttons: `AuthService.isAdmin` hides Add sector, Add industry, Add ETF type and Import CSV from normal users (Export CSV, favorites and drag and drop stay for everyone). The services enforce it too: folio-portfolio-api (`CurrentUser.requireAdmin` on the ETF catalog changes) and folio-market-feed-svc (`AdminOnlyFilter` on adding a sector or an industry, which makes the UI send the token on those two POSTs, see `needsAccessToken`). See `docs/screens.md`, "Who can change what". |
| 2026-12-19 | Company names and tickers in AI answers are links (`shared/components/stock-link`) that open `/stock/{market}/{symbol}` in a new tab. The stock page also handles ETFs: when the symbol list names the symbol an ETF it shows `app-etf-analysis` (with `autoAnalyse`) instead of the stock analysis; both start an analysis at once when none is saved. |
| 2026-12-19 | The US or India last used on each page is remembered for the session (`shared/state/market-memory.ts`, `sessionStorage`, cleared at sign out) by Sectors, IPO, ETFs, Stock screener and Watchlists; the Settings default market only applies the first time. Sectors: arrow to fold a sector's industries, and an admin-only delete icon with a confirm popup calling the new `DELETE /api/research/sectors/{id}?market=` (folio-market-feed-svc: admin only through `AdminOnlyFilter`, removes the industries and analyses, and a removed built-in sector is recorded in `removed_research_sectors` so the seeder does not re-add it). `needsAccessToken` now also sends the token on that DELETE. |
| 2026-12-20 | ESLint has no warnings left and fails on any (`--max-warnings 0`, the accessibility and OnPush rules are errors): popups focus with `appFocusOnOpen` and close from their backdrop only on a click on the backdrop itself, the watchlist dropdown ignores clicks inside it in its own document listener, and four pointer-only shortcuts carry an `eslint-disable-next-line` with the reason. |
| 2026-12-20 | All components are OnPush (none uses `Eager`): the watchlists page and its table, column editor, dropdown, CSV actions and add-stocks dialog keep their state in signals, and favorites and deleting symbols are replaced `Set`s instead of changed in place. |
| 2026-12-20 | Prettier enforced: all code formatted in one commit, `npm run format:check` runs in `npm run lint:all` in CI. The axe checks run as their own CI job in parallel with the smoke tests. |
| 2026-12-20 | Quality gates added: ESLint with the Angular template accessibility rules, stylelint (no raw hex) and the token ratchet as `npm run lint:all` in CI, and axe checks of 22 screens in both themes (`e2e/accessibility.spec.ts`, known findings listed there). Gain/loss colours follow one rule (`changeTone`, `--color-positive-*`, `--color-danger-text`), and Admin > Design shows every token and shared component. |
| 2026-12-20 | Shared UI components in `shared/ui/` (`app-card`, `app-dialog`, `app-badge`, `app-data-table`, `app-empty-state`, `app-error-banner`) wrap the patterns pages repeated; new dialogs and messages use them, older ones move over one screen at a time. |
| 2026-12-22 | Admin > Endpoints (`/admin/endpoints`, `AdminEndpointsPageComponent`) and `docs/endpoint-usage.md` list all 192 endpoints of the three backends with what each does and whether the web app and the iOS app call it, so the owner decides which to keep or delete. What an endpoint does is generated from the OpenAPI files (`scripts/generate-endpoint-catalog.py`); the web callers stay in `api-coverage.ts` and the iOS callers in `ios-endpoint-usage.ts`, both edited by hand with the feature. The keep or delete marks are kept in the browser only; nothing is deleted by the page. | Implemented |
| 2026-12-21 | Admin > Feature comparison (`/admin/features`, `AdminFeatureComparisonPageComponent`, rows in `core/admin/feature-parity.ts`) lists web features beside the iOS app's status, so the owner can pick what to build in iOS next; the list is edited in code with each feature. |
| 2026-12-20 | Design tokens: pages use `var(--color-...)`, `--radius-*`, `--text-*` and `--space-*` from `styles/_tokens.scss` (old short names `--muted`, `--panel` and so on are gone; `--c-xxxxxx` is only the palette behind them); `npm run tokens:check` is a ratchet on raw hex, palette names and px radii (`docs/design-system.md`). |
| 2026-12-20 | Inter is self-hosted (`@fontsource-variable/inter` in the styles of `angular.json`) instead of loaded from Google Fonts. Admin > Metrics (`/admin/metrics`) and the Grafana dashboard `folio-slo` state and measure the SLOs of the three backends from the Prometheus histograms (`docs/slos.md`); there is no SLA. The rest of the review's improvements are queued in `docs/long-term-todo.md`. |
| 2026-12-20 | The architecture diagram is a page of the app (`/admin/architecture`, `AdminArchitecturePageComponent`): `public/architecture/index.html` in an iframe (same origin, `?embedded=1`, themed and sized from the app), then the web and iOS pending-work lists (`core/admin/todo-items.ts`) and the endpoints no screen calls (`UnusedEndpointsComponent`, moved from the Admin page). folio-market-feed-svc now refuses a sector or industry name that an AI check says is not real (422, or 503 when it could not be checked) before saving it, so no analysis prompt is run for names such as ABCDXYZ. |
| 2026-12-20 | Stock and ETF analyses (stock page, watchlist AI popups, ETF rows) no longer start an AI call when nothing is saved: they show the saved analysis, or "not analysed yet", and wait for the person to press Analyse with Gemini or Groq (`autoAnalyse` removed from `EtfAnalysisComponent`). nginx fix: in the `/market-feed-docs` and `/accounts-docs` locations `set` now comes before `rewrite ... break`, which had left the proxy variable empty (500 on the Dev Swagger pages). |
| 2026-12-20 | Sectors and ETFs are one route per market (`/sectors/us`, `/sectors/india`, `/etfs/us`, `/etfs/india`, built by `core/features/market-routes.ts`) instead of an in-page US/India switch: the address is the market, so back, bookmarks and reloads keep it; the bare address redirects to the last-used market (`market-memory`), else the Settings default; a market switched off for the role redirects to the other. The top bar's drop-down is data-driven (`ShellComponent.menus`) and serves Sectors, ETFs and Watchlists. No API or backend change: every call already carried `market`. IPO and Stock screener keep their in-page switch. |
| 2026-12-19 | A new tab (a stock link in an AI answer) takes the sign in from an open tab: `AuthService` asks over a same-origin `BroadcastChannel` (`core/auth/session-channel.ts`), a tab that signed in itself renews if needed and answers with the access token only, never the refresh token (it works once, so sharing it would sign tabs out). The borrowed session is marked `borrowed`, asks again when it runs out and signs out when nobody answers; signing out in one tab signs out all. Nothing goes to `localStorage`. |
| 2026-12-20 | Caffeine caches in the three APIs for reads that change rarely: page switches per role (accounts), the shared part of the ETF catalog per market (portfolio; favorites stay uncached), sector and stock-symbol lists (market feed). Each has a `@CacheEvict` on every writer and an expiry as the safety net; evictions run after the commit. Saved AI analyses and provider answers are not cached. Hit ratio: overview dashboard. | Implemented |
| 2026-12-20 | One error body in the three APIs: RFC 9457 `application/problem+json` (`type`, `title`, `status`, `detail`, `instance`) plus `message`, `details` and `timestamp` so the web app and e2e stubs keep working (market feed also keeps `errors`). Spring's own request errors keep their status instead of becoming a 500; the portfolio and market-feed filters write the same body. The web app reads `message`, then `detail`. | Implemented |
| 2026-12-20 | Resilience4j on provider calls in folio-market-feed-svc: one circuit breaker per provider host in the shared RestClient interceptor (network error, timeout or 5xx count; 4xx and 429 never do), one jittered retry of a GET after a failed connection or 502/503/504, and a Resilience4j RateLimiter for Finnhub. The quota pauses stay hand-written because their reason and end time are shown to people. | Implemented |
| 2026-12-20 | Rate limits with Bucket4j (in memory, per instance): the ten AI POST endpoints of folio-market-feed-svc per person (valid access token) and per client address, and the public POSTs of folio-accounts-api (sign in, registration, recovery) per address; 429 with `Retry-After` and the wait in the problem `detail`, which the web app shows. The address is the last `X-Forwarded-For` entry (nginx appends it); the API ports are not published. The per-email sign-in lock stays. | Implemented |
| 2026-12-20 | SpotBugs (with FindSecBugs) and ArchUnit in all three APIs, inside `mvn verify`. Real findings were fixed (charset, dead store, null checks, NullPointerException catches in the token readers, a reader not closed) and the rest are accepted one by one in `spotbugs-exclude.xml` with a reason. ArchUnit rules follow the project instructions; existing package cycles (accounts and market feed) are recorded in `archunit_store` so only new ones fail. The market feed refuses a line break in a path or parameter with 400 (log forging). Open: DTOs for the market data controllers, untangling the cycles. | Implemented |
| 2026-12-20 | Follow-ups of the Spring Boot wave: the market data controllers answer with a Response record per saved row instead of the JPA entity (same JSON, proven by a test and the OpenAPI schemas); the mutual fund catalog and the IPO answers are on Caffeine, bounded; the portfolio API limits its two CSV imports per person and per address; folio-accounts-api has no package cycles (Account in `identity`, token types in `common.security`); the web app reads `detail` of an error first; the shared testing skill mentions Testcontainers, ArchUnit and SpotBugs. | Implemented |
| 2026-12-20 | Open sections and server-found news in the AI analyses: the stock, ETF and sector answers keep their typed fields and add `sections` (title, text, bullets, optional table) that the editable prompt decides, shown by one shared `app-analysis-sections` component; news is fetched by the market feed (Finnhub for the US, NewsAPI for India), only headlines go to the AI and the saved links come from the source, because the AI cannot open a website. Google News RSS blocks servers and Tapetide's free access ended, so neither is used. | Implemented |
| 2026-12-21 | The database is the one reference for the AI prompts: a prompt saved in Admin lives only in `ai_prompts.prompts` and wins; the prompt text files are built-in defaults that the app never writes, so the Admin page shows no file status and Delete returns to the default. News in the analyses has no links (headline, publisher and date only); when no live news is found the model gives the main news it knows, marked MODEL KNOWLEDGE. | Implemented |
| 2026-12-21 | Sign in and recovery without email: registration returns a recovery code that `app-recovery-code` shows once (Copy, Download, a box to tick) and `/forgot-password` takes email, code and a new password (`RecoveryService.resetWithCode`); an admin gets **People and recovery** (`/admin/users`) to unlock a locked sign in and to give a temporary password, which sets `mustChangePassword` in the token answer: `AuthService` keeps it in the session and `authGuard` sends every route to `/set-password` until the person chooses their own (the accounts service does not block calls itself). The Profile page makes a new code (password asked) and changes the email at once. Date of birth and industries are optional, and the admin can close registration (Website details). The emailed-link code stays dormant in folio-accounts-api for a later, admin-switchable email way (to-do list). |
| 2026-12-21 | Admin delete and password eye: People and recovery has a Delete button (confirm dialog) that calls `DELETE /api/v1/admin/accounts/{id}`: the account keeps its data with the status DELETED, every sign-in ends and the email moves to `email_before_deletion` so the same address can register again (also true for a person's own delete). Every password input sits in `app-password-field`, which puts a show / hide eye button inside the field (the register page's "Show the passwords" checkbox is gone). |
| 2026-12-22 | Switch an admin off without deleting the account: `POST /api/v1/admin/admins/{id}/disable` and `/enable` in folio-accounts-api (status `DISABLED`, all sessions ended, never your own account or the last active admin; activity `ADMIN_DISABLED` and `ADMIN_ENABLED`), a Status column and button on Admin accounts and the iOS Admin screen. folio-portfolio-api no longer answers a call without a token in the cluster and the compose file (`ALLOW_ANONYMOUS=false`; the code default stays `true` for tests). folio-market-feed-svc `AdminOnlyFilter` now also protects every `/api/prompts` call and the four job-start POSTs (`/api/digest/run`, the NSE, Nasdaq and mutual fund syncs); `needsAccessToken()` and the iOS `AuthorizingTransport` send the token on them. New `core/http/http-policy.interceptor.ts` (GET retry with back-off, 45 s timeout, in-flight sharing, 60 s cache of stable reads) and `core/http/request-id.ts` (`Reference: <X-Request-ID>.` on server failures). The dashboard dialogs and add to watchlist are `app-dialog`; `watchlists.component.ts` hands its columns, starred stocks and market data loading to plain classes (`watchlist-columns-state.ts`, `watchlist-favorite-symbols.ts`, `watchlist-market-data.ts`). |
| 2026-12-22 | Every market feed call needs a token: `auth/SignedInFilter` in folio-market-feed-svc (any role, 401 otherwise; only `GET /api/digest/health` is open; `auth.require-sign-in`, off only in tests), `needsAccessToken()` and the iOS `AuthorizingTransport` send it on every `/api` call. `core/auth/session-watcher.ts` checks the session at the first click after a pause and on return to the tab, renews the token every 30 seconds and signs an idle tab out after 30 minutes; Sign in says why (`?reason=expired` or `idle`). New Admin > System status (`/admin/status`) from `GET /api/v1/admin/system/status` of folio-accounts-api: health of the three services, Prometheus numbers and the accounts database in numbers. |
| 2026-12-22 | Mutual Funds side list: the find box also searches fund names and fund houses (existing `GET /api/mutual-funds/funds?q=`, 300 ms after the last key, the 50 largest matches) and keeps the types and categories of the found funds in the type list. ETFs (US and India): a favorite type is listed once, under Favorite ETF types, and no longer again under ETF types; dragging the others keeps the favorites' places. UI only, no backend change. | Implemented |
| 2026-12-22 | Sectors and industries no longer ask Gemini or Groq when opened with nothing saved (`SectorDetailComponent` lost its automatic first request); the person presses **Analyse with …**, as on the ETF page. | Implemented |
| 2026-12-22 | AI timing and 30-day retention: `ai/AiMetrics` in folio-market-feed-svc records `folio_ai_request_seconds{provider,type,outcome}`, `folio_ai_wait_seconds`, `folio_ai_job_seconds{type,outcome}`, `folio_ai_fallback_total` and `folio_ai_model_fallback_total`, and logs one line `AI request finished` per provider call (the seven analysis services start their job with `AiMetrics.job(type, …)`; the two clients time each request). New Grafana dashboard `folio-ai-dashboard.json` and, on Admin > Metrics, its panels in iframes (`core/admin/ai-panels.ts`; Grafana `GF_SECURITY_ALLOW_EMBEDDING=true`). Loki keeps logs and Prometheus keeps metrics 30 days (was 7); at about 13 MB of logs a week and 6 MB of metrics a day the 2 GiB volumes are enough. `AdminOnlyFilter` matches `/api/prompts` without a regular expression (SpotBugs ReDoS finding). | Implemented |
| 2026-12-22 | Native AI cards on Admin > Metrics: `GET /api/v1/admin/system/ai?range=1h|6h|24h|7d|30d` in folio-accounts-api (admin only; `AiUsageService` and `PrometheusQueries`, the range is one of five fixed windows so nothing the caller sends reaches PromQL; empty answer with `prometheusAvailable=false` when Prometheus is not set or away). The web reads it through `SystemStatusService.getAiUsage` and shows cards and two tables above the Grafana panels. | Implemented |
| 2026-12-22 | Mutual Funds left list: favorite funds, funds under a category and found funds are one line each (name only, ellipsis, full name as the tooltip) instead of three rows with the category or amount. CSS only (`.fund-pick` in `_mutual-funds.scss`). | Implemented |
| 2026-12-22 | Edit an admin (`PUT /api/v1/admin/admins/{id}`: username, name, email; the add popup doubles as the edit popup, all four boxes required and starred). People and recovery has a Status column (Active, Locked, Switched off, Deleted), real pages (10, 20, 50) and a search the service runs (`q` on `GET /api/v1/admin/accounts`: email or name contains the text), instead of filtering only the rows already loaded. |
| 2026-12-22 | Claude is a third, paid AI provider for admins only (web first; iOS later). folio-market-feed-svc: `AiProvider.CLAUDE`, `ClaudeSectorAnalysisClient` (Messages API with structured output and streaming, one retry without the schema if the API refuses it; key `claude.api-key` / `CLAUDE_API_KEY` from the ignored `application-secrets.yml`, never in the repo; model Sonnet 5.5 or Haiku 5.5 chosen by an admin), the switch and model in table `ai_setting` (`AiProviderSettings`, off until an admin turns it on), `GET /api/ai/providers` and admin-only `GET`/`PUT /api/ai/providers/claude`, and `AiProviderAccessFilter` on the analysis POSTs: `provider=CLAUDE` from a non-admin or while off is 403, and `AUTO` becomes Claude, Gemini, Groq for an admin while Claude is on (everyone else keeps Gemini then Groq). Existing PostgreSQL databases have a check of the two older provider names on the provider columns: `AiProviderSchemaFix` widens them at start. Metrics, dashboard and rate limits cover it through the `provider` label. Web: `AiProvidersService`, the Paid badge (`app-ai-provider-name`), the Claude buttons and Admin > AI providers. Saved analyses stay one per provider. |
| 2026-12-25 | Each AI provider has an admin switch (Gemini and Groq on by default, Claude off). `AUTO` no longer puts Claude first for an admin, so nothing paid is asked without choosing it. AI answers are no longer cut or thinned: the parsers keep every entry that holds anything (no caps on sections, bullets, rows, columns or screener stocks), crypto, IPO, mutual fund and ETF type analyses have free-form `sections` like stock, ETF and sector, and the donut legends list every segment. The lengths the prompts ask for are unchanged, because Groq's free plan could not return more. |
| 2026-12-25 | An admin can check an analysis against what the AI really sent. folio-market-feed-svc keeps each analysis's answer text (every part) in `ai_raw_answers`, one row per kind, subject and provider, found by provider and `generatedAt`; `GET /api/ai/raw` is admin only. The web shows it with `shared/components/raw-response` beside Fetch new. Analyses written before this have none. The watchlist analysis popups also show the research-site icons beside the name. |
| 2026-12-25 | Analyses are drawn, not only written. The stock answer has an `orderBook` field (US$ billion or ₹ crore, set by the market), and every request whose answer has free `sections` also asks for comparable figures as table numbers with one unit per column (`ai/SectorAnalysisPrompt`, so it holds whatever the editable prompt says). The web draws bars for such columns (`column-bars.ts`). The stock analysis can be listened to like the others. |
| 2026-12-25 | Watchlist rows have a Buy button that reuses the portfolio's holding popup (no new endpoint): it reads the market's holdings first, so a held stock is updated (`PUT`) and another added (`POST`). Every table's rows scroll under a fixed header through one global rule, `div:has(> table)`, so tables need no class of their own. |
| 2026-12-25 | Every AI analysis has one **Fetch AI** button (`provider=AUTO`: Gemini, then Groq) and the provider buttons and the Settings choice of provider are gone; admins decide under Admin > AI providers. folio-market-feed-svc keeps one analysis (and one raw answer) per subject and deletes the other providers' rows after a successful save, so rows saved earlier for two providers go when that subject is next fetched; the UI shows the newest meanwhile. Groq's `json_validate_failed` was reported as `invalid_request_error`, which also stopped its retry: the code is now read before the type, `GROQ_REASONING_EFFORT` is `medium` (with `high`, the free plan's 8,000 tokens a minute ran out mid-answer on the larger stock schema) and the retry uses `low`. In the watchlist popup the analysis header stays on top, and Listen starts at the report's first words. | Implemented |
| 2026-12-25 | A **Notes** page, modelled on Study Track's own notes (its notes on study questions have no counterpart here). Notes live in folio-portfolio-api (`user_notes`, V28) and the owner is always the token's account: unlike other per-user data, the admin cannot read them. The page is a switch like the others (`notes`, folio-accounts-api V15), on for both roles. Web only. | Implemented |
| 2026-12-25 | Every AI analysis can be **minimized**. The writing already runs in the background in folio-market-feed-svc, so no API changed: the web app keeps the minimized analyses in `AnalysisWindows` and renders them in a dock outside the router, where each goes on checking until it is ready. The dock is loaded only when something is minimized. Web only. | Implemented |
