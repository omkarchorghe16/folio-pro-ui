# Pending work on the web app

What is not done yet, as of 2026-12-19, grouped by what is needed to start it. Nothing in the first three sections is
built; when one starts, move it to the docs of the screen or service it becomes (`docs/screens.md`, `docs/code-map.md`)
and delete it from here. Update this file in the same commit that finishes or adds an item, and mirror the change in `src/app/core/admin/todo-items.ts`, which shows these lists (and the iOS ones) on Admin > Architecture.

## Planned features (decided, to build later)

| Item | What it means | Notes |
|---|---|---|
| Technical analysis | Indicators on the stock page and in the AI analysis: moving averages, RSI, MACD, support and resistance, volume trend. | Today there is only a Trend and a 52-week range column. The product copy (`docs/brand-and-content.md`) does not claim it until it exists. Needs price history from the market feed service. |
| Default watchlist | A Settings choice of which watchlist (US or India, and which list) opens first. | Not shown on the Settings page until built. |
| Notifications | Price alerts, a daily portfolio summary and an evening market digest, with switches on the Settings page. | Needs a real alert system and an email or push service first; today nothing sends them, so no switches are shown. |
| Two-factor sign-in | A second step at sign in (authenticator app or one-time code). | A project of its own in folio-accounts-api and the sign in page. Biggest security addition. |
| Email check at registration | Confirm that a new account owns its address, with the same emailed links as the password reset. | folio-accounts-api has the link machinery (V11); the registration flow does not use it yet. |
| Email on a new sign-in; limit sessions per account | A safety net for stolen passwords. (A notice already goes out after a password reset and after an email change.) | folio-accounts-api. |
| iOS app architecture diagram | A separate diagram of the iOS app's flow (its sign in, tokens, calls and anonymous mode), next to the web one, linked from the Admin page. | The iOS flow differs from the web app's (`ALLOW_ANONYMOUS` is kept for it). Not started on purpose; do it when the iOS app work begins (roadmap in the `folio-pro-ios` repository). Also add it to `public/architecture/` and the "Architecture diagram and API coverage" rule. |
| Disable an admin | Switch an admin off without deleting the account. | folio-accounts-api and the Admin accounts page. |

## Decided, not yet visible

| Item | State |
|---|---|
| Delete my account | The backend is done and soft (`DELETE /api/v1/accounts/me` marks the account `DELETED`, ends every sign in, keeps the data). There is no screen for it on purpose; add one only when asked. |

## Needs the owner (content and decisions)

| Item | What to do |
|---|---|
| Company details and app store links | Fill in **Admin > Website details** (legal name, phone, email, address, Android and iOS links). Until then the About page shows no contact card and no QR codes. |
| Real screenshots | Replace the illustration on the sign in page with a real analysis screenshot once there is a good example (`docs/brand-and-content.md`, "Images and assets"). |
| Real email sending | Forgot password and email change work, but until `MAIL_MODE=smtp` and the `SPRING_MAIL_*` values are set on folio-accounts-api, the emails (links included) are only written to its log. Choose a mail provider, set them, and check that a reset email arrives. The admin invitation email (Add an admin) needs the same setup. | `folio-accounts-api/docs/setup.md`, "Sending real emails". |
| Mail provider choice | SMTP is only the protocol; the provider is what may cost money. Gmail with an app password is free (about 500 emails a day, needs 2-step verification) and quickest for a first setup. Brevo has a free tier (about 300 a day); Amazon SES is about $0.10 per 1,000 emails and fits if the app moves to AWS. Limits change, so check each provider's pricing page. Settings: `MAIL_MODE=smtp`, `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT` (587), `SPRING_MAIL_USERNAME`, `SPRING_MAIL_PASSWORD` (keep in `.env` or a Kubernetes secret). | Also set a `From` address the provider allows and `APP_PUBLIC_URL` to an address people can open (the links in emails start with it). A sending domain (about $10 to $15 a year) keeps mail out of spam. |
| Admin account details | Account 1 still has placeholder personal details; edit them on the Profile page. |
| Legal text review | The Disclaimer, Privacy policy and Terms are starter text in `core/site/site-info.ts`. Have them reviewed before a public launch. |

## Platform and security

| Item | State |
|---|---|
| Anonymous calls | folio-portfolio-api still answers a call with no token as the admin (`ALLOW_ANONYMOUS=true`, kept for the iOS app). Set it to `false` when the iOS app signs in. |
| Token check in folio-market-feed-svc | It checks an admin token only when a sector or an industry is added. It holds no personal data, but its other admin endpoints (the admin actions, the AI prompts) should be admin-only too before it is public. |
| Production environment | The dev environment is Docker Desktop Kubernetes on one Mac. No always-on cluster, shared database or domain yet. |
| Retention | Purge old `login_activity` lines and ended sessions; keep the sign-in limiter across restarts; trust `X-Forwarded-For` only from the proxy. |

## Quality

| Item | State |
|---|---|
| Light theme on real data | The light theme was checked on empty and sample screens. Look at the stock page, sector analysis, IPO, Mutual Funds and a watchlist with rows, and tune any color in `styles/_theme.scss`. The sector chart palette is fixed for both themes. |
| Unit tests | Every dialog has a spec now. Some dashboard parts and the page components of the watchlists still have little. Coverage is about 78% of statements (the gate is in `angular.json`). |
| `watchlists.component.ts` | About 750 lines. The rules without state are out (see the architecture decision log); what is left is the page state and its HTTP callbacks (market data loading, favorites, saving). Split further only when one of those changes. |
| Dashboard decimals | Money on the Dashboard is whole dollars and rupees by design; a per-share price under a dollar or a rupee would lose its meaning. Revisit if penny stocks matter. |

## Improvement programme (from the 2026-12-20 review, built in this order)

Decided by the owner on 2026-12-20. Done so far: the self-hosted font, the SLO dashboard (`k8s/logging/folio-slo-dashboard.json`) and Admin > Metrics (see `docs/slos.md`). The rest is queued; each row moves to the docs of what it becomes when built.

| Item | What it means |
|---|---|
| Design tokens, rest | Done: the semantic colour, radius, type and spacing tokens (`_tokens.scss`, `docs/design-system.md`), every use of the old short names and of the commonest palette colours moved, px radii consolidated to three, and the `npm run tokens:check` ratchet. Left: about 200 uses of `--c-xxxxxx` palette names (near duplicates such as the three muted greys to merge, which changes looks slightly, so check each in both themes), then delete the palette names from pages. |
| Apply the type, spacing and breakpoint scale | The scale exists as tokens; existing pages still use 54 different font sizes, free spacing and 11 breakpoints. Move them to the tokens page by page (looks change by a pixel or two), then add the stylelint rule. |
| Shared components, rest | Built in `shared/ui/` (`app-card`, `app-dialog`, `app-badge`, `app-data-table`, `app-empty-state`, `app-error-banner`; see `docs/design-system.md`) and used by the sector, admin, prompt, ETF and crypto dialogs, the Architecture page and the Metrics page. Left: the dashboard dialogs (portfolio entry, stock holding, portfolio breakdown, which have their own look and a close button) still use their own `<dialog>`; the roughly 80 error messages to `app-error-banner`, and the old `.badge`, `.chip`, `.age-badge`, `.empty-state` styles to `app-badge` and `app-empty-state`, one screen at a time with its spec. |
| Lint, rest | Done: ESLint (`@angular-eslint`, template accessibility rules), stylelint (no raw hex) and the token ratchet, run by `npm run lint:all` in CI. ESLint has no warnings left and `npm run lint` fails on any (`--max-warnings 0`); a popup uses `appFocusOnOpen` (no `autofocus`) and closes from its backdrop only when the click lands on the backdrop itself. Prettier is done: all code (`src`, `e2e`, root `.ts`) was formatted in one commit and `npm run format:check` is part of `npm run lint:all` in CI (`npm run format` fixes; Markdown, JSON, YAML and the shared dev-standards files are not covered). |
| axe accessibility checks, rest | Done: `e2e/accessibility.spec.ts` runs axe (WCAG 2.0/2.1 A and AA) on 22 screens in both themes; the colour of filled buttons, badges, the watchlist drop-down and several button names were fixed from its findings. Left, listed in `KNOWN` in that file: the orange service badge on Admin > Logs and the blue secondary button on Portfolio (light theme, 4.4:1 instead of 4.5:1). Runs as its own CI job in parallel with the smoke tests, with CSS transitions switched off instead of a fixed wait (`npm run e2e:a11y`). Next: screens with data, open dialogs and the error states. |
| HTTP error interceptor and data access | One interceptor for consistent messages (with the `X-Request-ID` shown to the person), retry with back-off for GET only, a timeout, and de-duplication plus short caching of stable reads (feature flags, preferences, symbol and sector lists). |
| OnPush everywhere | The control flow migration is done (no `*ngIf` or `*ngFor` left). Done: no component uses `Eager` any more; the watchlists page and its children keep their state in signals and replace a `Set` or array instead of changing it in place, and `e2e/flows.spec.ts` checks star, remove and column reorder in a browser. Left: moving the remaining Subjects to signals and `httpResource` where it fits. |
| Splitting big components | `watchlists.component.ts` (about 750 lines) and the large dashboard dialogs; `@defer` for heavy parts below the fold, route preloading for the next page, `NgOptimizedImage` for the four images. |
| Lighthouse CI and coverage | Lighthouse CI with budgets (LCP under 2.5 s, INP under 200 ms, CLS under 0.1) and a coverage gate raised towards what is reached (78% statements). |
| Flyway baseline for folio-market-feed-svc | **Not started: the owner decided on 2026-12-20 to do this later.** It uses `ddl-auto: update` and no Flyway, so the schema can drift. Write a baseline migration from the live schema, then set `validate`. Needs a dump of the live dev database and the owner's go-ahead first; `PostgresSchemaIntegrationTest` in that repository is the place to prove the baseline on a throwaway PostgreSQL before it goes near live data. |
| Caffeine caching (all three APIs) | Done for page switches per role (accounts), the shared ETF catalog per market (portfolio) and the sector and stock-symbol lists (market feed): `@Cacheable` with an expiry, `@CacheEvict` on every writer, hit ratio on the overview dashboard. Left: replace the hand-written caches of the mutual fund catalog and the IPO lists with Caffeine; saved analyses stay uncached on purpose (the app polls them while a job runs); a shared cache (Redis) only if the APIs ever run as several replicas. |
| One error contract | Done in all three APIs: every error is an RFC 9457 `application/problem+json` body (type, title, status, detail, instance) and also carries message, details and timestamp, which the web app reads (market feed keeps errors too). Spring request errors such as a 415 keep their status instead of becoming a 500, and the two filters (user scope, admin only) use the same body. Left: move the app and the e2e stubs from message to detail, then drop message; list the problem in each OpenAPI file; the iOS app already reads detail. |
| Resilience4j on provider calls | Done in folio-market-feed-svc, the only API with quota-limited providers: one circuit breaker per provider host (a failing provider is refused at once for 30 seconds instead of each call waiting for its timeout), one jittered retry of a GET after a failed connection or HTTP 502, 503 or 504 (never a 429 or a read timeout, so no quota is spent twice), and the Finnhub limiter as a Resilience4j RateLimiter; panels on the providers dashboard. Left on purpose: the quota pauses (Tapetide, Gemini, Groq, FMP, Groww never retries a 429) because a person sees their reason and end time, the durable daily counts, and the serialized fetches. Left to do: a bulkhead (a cap of parallel calls per provider) if load ever needs it, and a decision whether the AI clients should get a circuit breaker with a fallback. |
| Rate limiting | Bucket4j on the expensive and public endpoints (the AI calls first), per user and per IP; today only sign-in is limited. |
| Testcontainers | Done in all three APIs: `PostgresMigrationIntegrationTest` (portfolio and accounts: real Flyway migrations on PostgreSQL 16, Hibernate validates, and in portfolio the H2 `test-schema.sql` must match the migrations) and `PostgresSchemaIntegrationTest` (market feed: Hibernate creates every table, `nulls first` queries run). Tagged `postgres`: skipped when Docker is not running, and `-DexcludedGroups=postgres` (or the `excludedGroups` property in `pom.xml`) leaves it out if the pipeline gets too slow. Left: SpotBugs and ArchUnit. |
| Pagination (explained, to decide) | No list endpoint is paged (two `Pageable` uses, both in accounts). Add `page`, `size` (maximum 200) and `sort` to the list endpoints that can grow: login activity, sign-ins, favorites per list, portfolio entries, research sectors and saved analyses. Small fixed lists (feature flags, columns, watchlist names) stay unpaged. It changes the response shape, so the web app and the iOS app move together, behind a new `/api/v2` path or a `page` parameter that is optional at first. Not started until the owner decides when. |
| Virtual threads and the connection pool (explained, to decide) | Java 21 can run each request on a virtual thread (`spring.threads.virtual.enabled=true`), which helps folio-market-feed-svc most because it waits on slow providers. Do it with a tuned Hikari pool (a pool of 10 serves many virtual threads; watch `hikaricp_connections_pending`), and check queries with `EXPLAIN` and add indexes for the slow ones. Not started: it needs the SLO dashboard to show before and after. |
| nginx compression (explained) | Today nginx sends no gzip or brotli, so JavaScript travels at its raw size (475 kB initial instead of about 125 kB). Enable `gzip on` with `gzip_types` for JS, CSS, JSON and SVG, `gzip_min_length 1024` and `gzip_vary on`; brotli needs a module the stock image lacks, so gzip first. Pre-compressed `.gz` files (`gzip_static on`) avoid the CPU cost: the build can write them. API JSON is compressed too, which also helps the slow market data lists. |
| nginx security headers (explained) | Add to the `server` block: `Content-Security-Policy` (default-src 'self'; style-src 'self' 'unsafe-inline' for the component styles; connect-src 'self' and the Grafana origin; frame-src 'self' because the architecture page is embedded; now that the font is self-hosted no Google origin is needed), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` with the browser features off, `X-Frame-Options: SAMEORIGIN` and, once there is https, `Strict-Transport-Security`. Roll out the CSP as `Content-Security-Policy-Report-Only` first and read the reports before enforcing. Test with e2e on every screen. |
| nginx caching and conditional requests (explained) | Hashed assets already have `immutable`. Still to do: `index.html` and `/architecture/` stay `no-cache` with an `ETag`; stable API reads (symbol lists, sector lists) get a short `Cache-Control: private, max-age=60` from the backend plus an `ETag` (Spring `ShallowEtagHeaderFilter`) so a repeat visit costs a 304. Never cache anything that carries a token in a shared cache: keep `private`. |
| SLO alerts | Alertmanager with burn-rate alerts (1 hour above 14, 6 hours above 6), sent to a channel the owner picks (mail or Slack). Needs the alert destination decided. |
| Business metrics | Counters and gauges the code does not record today: AI analyses by provider and outcome and their duration, the Gemini to Groq fallback count, provider pauses, the age of each scheduled job's last success, queue depth. They fill the "not measured yet" rows on Admin > Metrics. |
| Tracing | Micrometer Tracing with OpenTelemetry, the `X-Request-ID` as the trace id, shown in Grafana next to the logs. |
| Web vitals | Real-user Core Web Vitals sent to a small endpoint and shown on the SLO dashboard (needs a place to store them). |
| Longer term | Service worker (offline shell), i18n (two entries exist in `angular.json`), a staging environment, and an SLA only when a hosted production environment exists. |

