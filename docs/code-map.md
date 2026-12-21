# Code map

Where to look for each screen. Paths are under `src/app/`. **8081** is folio-portfolio-api, **8082** is
folio-market-feed-svc, **8083** is folio-accounts-api. Keep this file in step with `app.routes.ts` and the services: when a route, service or endpoint
is added, moved or removed, change its row here in the same commit.

## Screens

| Route | Page and parts (`features/`) | Services (`core/`) | Endpoints |
|---|---|---|---|
| `/login` | `login/`, `shared/components/brand-points`, `analysis-preview` | `auth/auth.service`, `auth/accounts-error` | 8083 `/api/v1/auth/login`, `/auth/admin/login`, `/auth/refresh`, `/auth/logout` |
| `/forgot-password`, `/reset-password`, `/confirm-email` (open to everyone, loaded on demand) | `recovery/` (`forgot-password.component`: email, recovery code and new password, then shows the new code with `shared/components/recovery-code`; `reset-password.component` and `confirm-email.component` read `?token=` from an older emailed link) | `auth/recovery.service`, `auth/accounts-error` | 8083 `/api/v1/auth/reset-with-code`, `/auth/reset-password`, `/auth/confirm-email` (`/auth/forgot-password` is dormant) |
| `/set-password` (signed in; the only page that opens after an admin gave a temporary password, `authGuard` sends everything else here) | `recovery/set-password.component` | `auth/profile.service` (`changePassword`), `auth/auth.service` (`mustChangePassword`, `passwordChanged`) | 8083 `/api/v1/accounts/me/password` |
| `/register` | `register/` (loaded on demand) | `auth/registration.service`, `auth/accounts-error` | 8083 `/api/v1/registration/options`, `/api/v1/registration` |
| `/dashboard` | `dashboard/` (`dashboard.component`, `portfolio-entry-dialog`, `stock-holdings-panel`, `sector-allocation*`, `holding-calculations.ts`, `portfolio-entry-rows.ts`, `portfolio-store.ts`, `portfolio-valuation.ts`, `holding-states.service.ts`) | `portfolio/portfolio-entries`, `portfolio/portfolio-value-sources`, `portfolio/stock-holdings`, `portfolio/holding-prices` | 8081 `/api/v1/users/{id}/…`; prices from 8082 `/api/market/{us\|india}` |
| `/portfolio` | `portfolio/` | same as the dashboard | same as the dashboard |
| `/stock/:market/:symbol` | `stock-page/` | `watchlists/stock-analysis`, `market/us-market`, `market/india-market`, `market/us-symbols`, `market/nse-symbols` | 8082 `/api/stocks/{market}/…`, `/api/market/…`, `/api/us/nasdaq/symbols`, `/api/india/nse/symbols` |
| `/watchlists/us`, `/watchlists/india` | `watchlists/` (page plus `watchlist-table/`, `watchlist-dropdown/`, `column-editor/`, `add-stocks-dialog/`, `create-watchlist-dialog/`, `watchlist-csv-actions/`, `stock-analysis/`, `market-data/`; the page's plain logic is in `etf-symbols.ts`, `column-keys.ts`, `watchlist-lists.ts`, `analysis-subject.ts` and the texts in `watchlist-messages.ts`) | `watchlists/watchlists`, `watchlists/watchlist-import`, `watchlists/watchlist-export`, `watchlists/watchlist-column-preferences`, `watchlists/stock-analysis`, `market/us-market`, `market/india-market`, `market/fmp-profiles`, `market/tapetide-profile` | 8081 `/api/v1/watchlists`, `/api/v1/watchlists/import`, `/api/v1/watchlists/export`; 8082 `/api/market/{us\|india}`, `/api/fmp/profiles`, `/api/india/tapetide/{profile\|status}` |
| `/sectors/us`, `/sectors/india` (bare `/sectors` opens the last-used side; `core/features/market-routes.ts`) | `sectors/` (list with expand arrow and admin delete icon, one sector's analysis, charts, add and delete dialogs) | `sectors/sectors`, `sectors/sector-research`, `sectors/favorite-sectors`, `sectors/sector-order`, `shared/state/market-memory` | 8082 `/api/sectors`, `/api/stocks`, `/api/research/sectors` (`DELETE …/{id}` admin only); 8081 `/api/v1/users/{id}/favorite-sectors`, `…/sector-order` |
| `/ipo` | `ipo/` (`ipo.component`, `ipo-detail`, `ipo-analysis`, `ipo-lists.ts`, `ipo-view.ts`) | `ipo/ipo`, `ipo/ipo-preferences` | 8082 `/api/ipo`; 8081 `/api/v1/users/{id}/…` |
| `/etfs/us`, `/etfs/india` (bare `/etfs` opens the last-used side) | `etf/` (`etf.component`, `etf-catalog-store.ts`, `etf-analysis`, `etf-type-analysis`, `etf-csv-actions`, `etf-view.ts`) | `etf/etf-catalog`, `etf/etf-analysis`, `etf/etf-type-analysis` | 8081 `/api/v1/etf-catalog/{market}`; 8082 `/api/etfs/{market}/analysis`, `/api/etf-types/{market}/analysis` |
| `/crypto` | `crypto/` (`crypto-catalog-store.ts`, `crypto-analysis`, `crypto-dialog`, `crypto-view.ts`) | `crypto/crypto-catalog`, `crypto/crypto-analysis` | 8081 `/api/v1/crypto-catalog`; 8082 `/api/crypto/analysis` |
| `/mutual-funds` | `mutual-funds/` (`mf-store.ts`, `mf-landing`, `mf-fund-table`, `mf-fund-detail`, `mf-analysis`, `mf-sync-status`, `mf-view.ts`) | `mutual-funds/mutual-fund`, `mutual-funds/mutual-fund-analysis`, `mutual-funds/mutual-fund-preferences` | 8082 `/api/mutual-funds`, `/api/mutual-funds/analysis`; 8081 `/api/v1/users/{id}/…` |
| `/stocks` | `stocks/` (`stocks.component`, `screener-table.component`) | `screener/screener`, `sectors/sector-research` (sector and industry lists) | 8082 `/api/screener`, `/api/screener/saved`; `/api/research/sectors` |
| `/profile` (loaded on demand) | `profile/` (`profile.component` details and edit form, `profile-email.component` email change, `profile-security.component` password) | `auth/profile.service` (`requestEmailChange`), `auth/account-form` (rules shared with `/register`), `auth/device-label`, `auth/registration.service` (lists) | 8083 `/api/v1/accounts/me` (`GET`, `PUT`, `password`, `email`, `sessions`, `sessions/{id}`, `activity`), `/api/v1/registration/options` |
| `/settings` | `settings/settings.component.ts` (default market, theme, date and number format, compact tables, AI provider, hide amounts, Download my data) | `preferences/preferences`, `preferences/display-format`, `features/feature-flags`, `account/data-export` | 8083 `/api/v1/accounts/me/preferences` (`GET`, `PUT`); Download my data reads the profile (8083), portfolio entries, holdings, watchlists and crypto (8081) |
| `/about` (open to everyone) | `about/about.component.ts`, `shared/components/info-layout`, `qr-code`, `legal-links` | `core/site/site-info.ts` (static text and `BRAND`, the product copy also shown on `/login`), `site/site-settings` (company details, store links) | 8083 `/api/v1/site` (no token) |
| `/admin/site` (admin, loaded on demand) | `admin/admin-site-page.component.ts` | `site/site-settings` | 8083 `PUT /api/v1/admin/site` |
| `/disclaimer`, `/privacy`, `/terms` (open to everyone) | `about/legal-page.component.ts` | `core/site/site-info.ts` (static) | none |
| `/admin`, `/admin/admins`, `/admin/users` (People and recovery: unlock, temporary password, soft delete), `/admin/activity`, `/admin/logs`, `/admin/access`, `/admin/site`, `/admin/architecture`, `/admin/metrics`, `/admin/design`, `/admin/features` (admin only: `adminGuard`; all but the first load on demand) | `admin/` (`admin-feature-comparison-page.component` (web and iOS features side by side, `core/admin/feature-parity.ts`), `admin-design-page.component` (tokens and shared components, `core/admin/design-tokens.ts`), `admin-metrics-page.component` (the SLOs and links into the Grafana SLO dashboard, `core/admin/slo-items.ts`), `admin-architecture-page.component` (the diagram in an iframe, the pending-work lists from `core/admin/todo-items.ts`, `unused-endpoints.component`), `admin.component`, `admin-logs-page.component` (Grafana log links), `admin-access-page.component` and `admin-access.component` (page access by role), `admin-admins-page.component`, `admin-accounts.component` (admin accounts) and `add-admin-dialog.component` (the Add an admin popup), `admin-users-page.component` and `admin-users.component` (everyone who registered: Unlock and the temporary password), `admin-site-page.component` (website details and the registration switch), `admin-activity-page.component` and `admin-activity.component` (sign-in activity and active sign-ins), `admin-prompts.component` grouped by asset type, `prompt-dialog.component`) | `auth/admin-accounts`, `features/feature-flags.service`, `admin/admin-actions`, `admin/prompt`, `admin/log-links.ts`, `admin/api-docs.ts` (Swagger cards of 8081, 8082, 8083), `admin/api-coverage.ts` (endpoints of all three backends with no caller); the **Architecture diagram** button opens the static `public/architecture/index.html` | 8083 `/api/v1/admin/admins`, `/api/v1/admin/admins/{id}/invite`, `/api/v1/admin/accounts` (`GET`, `{id}/unlock`, `{id}/temporary-password`), `/api/v1/admin/features` (`GET` and the batch `PUT` behind Submit), `/api/v1/accounts/features`, `/api/v1/admin/activity`, `/api/v1/admin/sessions`; 8082 `/api/prompts` and the admin actions of both backends |

## Shared code

| Need | Where |
|---|---|
| Top bar, rail, search box, auth shell, metric card | `shared/components/` (`ShellComponent` first) |
| Card, dialog, badge, data table, empty state, error banner, password field (eye button inside the input) | `shared/ui/` (`docs/design-system.md`) |
| Fundamentals scorecard and size badge of an AI analysis | `shared/components/fundamentals-card` (groups of figures with a Strong, Average or Weak chip), `shared/components/scale-badge` (Large, Mid or Small; Small and Mid are highlighted); used by `watchlists/stock-analysis` and `etf/etf-analysis` |
| Focus a popup when it opens (replaces `autofocus`) | `shared/directives/focus-on-open.directive.ts` |
| Research-site icons for a ticker | `shared/components/research-links`, `shared/utils/research-links.ts` |
| Favorites plus dragging and saving a list (Sectors, IPO) | `shared/state/favorite-ordered-list.ts` |
| Row dragging and arrow-key moves (ETF, Crypto, Mutual Funds) | `shared/state/row-reorder.ts`, `shared/state/save-queue.ts` |
| Hiding amounts (Dashboard, Portfolio) | `shared/state/amount-privacy.ts`, `shared/components/privacy-toggle` |
| A company name or ticker in an AI answer (opens `/stock/{market}/{symbol}` in a new tab) | `shared/components/stock-link` (used by `sectors/sector-analysis-view`, `sector-competition`, `ticker-badge`, `ipo/ipo-analysis`, `watchlists/stock-analysis`, `etf/etf-analysis`, `etf/etf-type-analysis`, `shared/components/stock-table`, `stocks/screener-table`); the page is `stock-page` | none |
| The + beside a ticker (add to a watchlist) | `shared/components/add-to-watchlist`, `core/watchlists/watchlist-additions.service.ts` (`watchlists/watchlist-additions`), `watchlists/watchlists` (8081 `/api/v1/watchlists/{us\|india}/{id}/items`) |
| Prompt text helpers | `shared/utils/prompt-text.ts` |
| HTTP error text | `core/http/api-error.ts` (8081), `core/auth/accounts-error.ts` (8083) |
| Sign in session, route guard, token on calls | `core/auth/auth.service.ts`, `auth.guard.ts` (on every route except `/login`, `/register`, `/forgot-password`, `/reset-password`, `/confirm-email`, `/about` and the legal pages; it also sends a person with a temporary password to `/set-password`), `auth.interceptor.ts` (adds the token to 8083 `/accounts` and `/admin` calls only) |
| Dev proxy paths for 8082 | `proxy.conf.json` (repository root); nginx for images: `docker/nginx.conf.template` |
| Base URLs and the user id | `src/environments/` |

## Common tasks

| Task | Start here |
|---|---|
| New field in a watchlist column | `features/watchlists/market-data/` and the service's company record in folio-market-feed-svc |
| New backend call | a typed service in `core/<area>/`, a path in `proxy.conf.json` and `docker/nginx.conf.template` for 8082 |
| New AI analysis | copy the shape of `features/etf/etf-type-analysis.component.ts`; its prompt belongs to folio-market-feed-svc and appears on the Admin page |
| New route | `app.routes.ts` (lazy `loadComponent`), then this file and `docs/screens.md` |
