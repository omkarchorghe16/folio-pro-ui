/**
 * The pending work shown under the architecture diagram (Admin > Architecture). It mirrors two files, so a change to either
 * is made in both, in the same commit: the web app's `docs/long-term-todo.md`, and the iOS app's `docs/roadmap.md` in
 * folio-pro-ios (its "Pending", "Next" and "Known gaps" lists). The iOS app is not started from here.
 */
export interface TodoItem {
  item: string;
  detail: string;
}

export interface TodoGroup {
  title: string;
  items: TodoItem[];
}

/** Pending work on this web app, as of 2026-12-30 (`docs/long-term-todo.md`). */
export const WEB_TODO: TodoGroup[] = [
  {
    title: 'Being built now (owner, 2026-12-31), in this order',
    items: [
      {
        item: '1. Calculators',
        detail:
          'SIP, lump sum, and the monthly amount needed to reach a target. Web only, no backend. Estimates at a return the person types, not a forecast.',
      },
      {
        item: '2. Compare 3 or 4, recent comparisons, Compare with…',
        detail:
          'Two by default; a Compare more button adds a third and a fourth (four at most). Recent comparisons can be opened again, and stock, ETF, fund and coin views get a Compare with… button. Compare more has its own switch in Admin > Access, on for admins and off for users (owner, 2026-12-31). Needs a migration in folio-accounts-api.',
      },
      {
        item: '3. Important dates of holdings',
        detail:
          'Next results, ex-dividend and other dates of the stocks held now (not the watchlists), highlighted when near, on the Portfolio page and the dashboard, with a notice inside the app. Needs a source and an endpoint in folio-market-feed-svc. No email or push: nothing sends them yet.',
      },
      {
        item: '4. Compare with the market',
        detail:
          'How the holdings of today did over 3 months, 6 months and 1 year against the S&P 500 or Nifty 50, as a chart, on Performance & risk. By period, because purchase dates are not known (owner, 2026-12-31). Needs index and price history in folio-market-feed-svc.',
      },
      {
        item: '5. Goals',
        detail:
          'A goal (house, retirement) with a target amount and date, holdings linked to it and a progress bar. Needs tables and endpoints in folio-portfolio-api.',
      },
      {
        item: '6. Import from a broker file',
        detail:
          'Upload a CSV, Excel, PDF, screenshot or photo; an AI reads the holdings; the person checks and edits them; only Confirm saves. When holdings exist, a second confirmation replaces the current holdings of that country; the Sold table stays. All file types are on, each with a switch in the backend (owner, 2026-12-31). Personal details are removed from text before it goes to the AI; in a picture that is not possible, and the page must say so.',
      },
    ],
  },
  {
    title: 'Planned features (decided, to build later)',
    items: [
      {
        item: 'Technical analysis',
        detail:
          'Indicators on the stock page and in the AI analysis: moving averages, RSI, MACD, support and resistance, volume trend. Today there is only a Trend and a 52-week range column. The product copy (docs/brand-and-content.md) does not claim it until it exists. Needs price history from the market feed service.',
      },
      {
        item: 'AI summary on the Compare page',
        detail:
          'Below the comparison, a short AI answer to which of the two is better, for whom and why, written from both saved analyses. Decided by the owner on 2026-12-30 to build later. Needs a prompt, an endpoint and a table in folio-market-feed-svc, and uses AI quota. Today the Compare page shows the two analyses side by side and marks the better figures.',
      },
      {
        item: 'Default watchlist',
        detail:
          'A Settings choice of which watchlist (US or India, and which list) opens first. Not shown on the Settings page until built.',
      },
      {
        item: 'Notifications',
        detail:
          'Price alerts, a daily portfolio summary and an evening market digest, with switches on the Settings page. Needs a real alert system and an email or push service first; today nothing sends them, so no switches are shown.',
      },
      {
        item: 'Two-factor sign-in',
        detail:
          'A second step at sign in (authenticator app or one-time code). A project of its own in folio-accounts-api and the sign in page. Biggest security addition.',
      },
      {
        item: 'Email recovery and email check (switchable by an admin)',
        detail:
          'Today no email is sent: a forgotten password is reset with the recovery code, and an admin can unlock a sign in or give a temporary password (Admin > People and recovery). Later add the email way next to it: confirm the address at registration, an emailed reset link, and alert emails for a changed password or email. Add an admin setting to switch each way on or off, so the app can offer the code, the link, or both. folio-accounts-api keeps the link code dormant (V11, forgot-password, reset-password, confirm-email, MAIL_MODE); it needs a domain and a mail provider first.',
      },
      {
        item: 'Email on a new sign-in; limit sessions per account',
        detail:
          'A safety net for stolen passwords. (A notice already goes out after a password reset and after an email change.) folio-accounts-api.',
      },
      {
        item: 'Claude without API credit (Claude Pro, manual import)',
        detail:
          "Claude answers without API credit, from the owner's Claude Pro subscription. Step 1 (about a day): a Copy prompt for Claude button on each analysis builds the prompt, schema and a JSON-only line; the owner pastes it into claude.ai and pastes the JSON back into an Import answer box; the market feed checks it with the same parser as every provider and saves it as a Claude analysis (model Claude Pro, manual). Step 2 (2 to 3 days): a queue table manual_ai_jobs, a Queue for Claude Pro button, a worker script on the MacBook (scripts/claude-worker.sh, run by hand or by launchd) that takes waiting jobs, runs Claude Code non-interactively (claude -p) with the owner's Pro login, checks the JSON and posts it to an admin-only POST /api/ai/manual-jobs/{id}/result endpoint; failed jobs show a reason and can be queued again. Do not automate the claude.ai website (browser automation of a consumer product; against its terms), and do not insert rows straight into the analysis tables (that skips the parser). Pro usage limits cap how many analyses a day. Check Anthropic's terms for scripted use of a subscription first. Other free routes: Gemini and Groq as now, a local model (Ollama) as a fourth provider, or small API credit with Haiku and a spending limit. Decided 2026-12-22 to do it tomorrow, step 1 first; the iOS app follows (Import answer there is optional).",
      },
      {
        item: 'iOS app architecture diagram',
        detail:
          'A separate diagram of the iOS app\'s flow (its sign in, tokens, calls and anonymous mode), next to the web one, linked from the Admin page. The iOS flow differs from the web app\'s (a token on every call of the market feed). Not started on purpose; do it when the iOS app work begins (roadmap in the folio-pro-ios repository). Also add it to public/architecture/ and the "Architecture diagram and API coverage" rule.',
      },
    ],
  },
  {
    title: 'Decided, not yet visible',
    items: [
      {
        item: 'Delete my account',
        detail:
          'The backend is done and soft (DELETE /api/v1/accounts/me marks the account DELETED, ends every sign in, keeps the data). There is no screen for it on purpose; add one only when asked.',
      },
    ],
  },
  {
    title: 'Needs the owner (content and decisions)',
    items: [
      {
        item: 'Company details and app store links',
        detail:
          'Fill in Admin > Website details (legal name, phone, email, address, Android and iOS links). Until then the About page shows no contact card and no QR codes.',
      },
      {
        item: 'Real screenshots',
        detail:
          'Replace the illustration on the sign in page with a real analysis screenshot once there is a good example (docs/brand-and-content.md, "Images and assets").',
      },
      {
        item: 'Real email sending',
        detail:
          'Nothing is emailed today (the recovery code replaces the emailed reset link). Until MAIL_MODE=smtp and the SPRING_MAIL_* values are set on folio-accounts-api, any email (the admin invitation, the dormant reset links) is only written to its log. When the email way is added: choose a mail provider, set them, and check that a reset email arrives. folio-accounts-api/docs/setup.md, "Sending real emails".',
      },
      {
        item: 'Mail provider choice',
        detail:
          "SMTP is only the protocol; the provider is what may cost money. Gmail with an app password is free (about 500 emails a day, needs 2-step verification) and quickest for a first setup. Brevo has a free tier (about 300 a day); Amazon SES is about $0.10 per 1,000 emails and fits if the app moves to AWS. Limits change, so check each provider's pricing page. Settings: MAIL_MODE=smtp, SPRING_MAIL_HOST, SPRING_MAIL_PORT (587), SPRING_MAIL_USERNAME, SPRING_MAIL_PASSWORD (keep in .env or a Kubernetes secret). Also set a From address the provider allows and APP_PUBLIC_URL to an address people can open (the links in emails start with it). A sending domain (about $10 to $15 a year) keeps mail out of spam.",
      },
      { item: 'Admin account details', detail: 'Account 1 still has placeholder personal details; edit them on the Profile page.' },
      {
        item: 'Legal text review',
        detail:
          'The Disclaimer, Privacy policy and Terms are starter text in core/site/site-info.ts. Have them reviewed before a public launch.',
      },
    ],
  },
  {
    title: 'Architecture review (2026-12-26), in this order',
    items: [
      {
        item: '1. Backups and a tested restore',
        detail:
          'Done 2026-12-26: scripts/backup-db.sh runs every evening at 20:00 (launchd), keeps 7 days, and "check" restores the newest backup into a temporary database. Left for the owner: now and then copy one backup off the Mac, because a broken disk loses both.',
      },
      {
        item: '2. Spring Boot upgrade',
        detail:
          'Done 2026-12-26: accounts, portfolio and market feed run on Spring Boot 4.2.1 (Spring 7, Hibernate 7, Flyway 12, Jackson 3). Old and new versions gave the same answers on copies of the database, and the tables did not change.',
      },
      {
        item: '3. Update build packages, then automate it',
        detail:
          'Done 2026-12-26: npm audit is at 0. Dependabot opens weekly grouped pull requests in the five repositories and security-scan.yml scans the four images on every push to main, every pull request and every Saturday. Left for the owner: switch on Dependabot security updates in the settings of each repository.',
      },
      {
        item: '4. Security headers and gzip in nginx',
        detail:
          'Done 2026-12-26: Content-Security-Policy, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy and gzip (docker/nginx.conf.template). Strict-Transport-Security waits for https.',
      },
      {
        item: '5. Containers: no root, memory limits',
        detail:
          'Done 2026-12-26: every container runs as a normal user with a read-only file system and no extra rights. Each Java service has 512 MB reserved and at most 1 GB (half of it heap), the web app 64 and 128 MB. No CPU limit.',
      },
      {
        item: '6. Alerts and a last-success metric for jobs',
        detail:
          'Done 2026-12-26: five rules in Prometheus (a service down, many errors, no backup for 30 hours, a failed job, a provider that keeps failing), shown to admins on the bell and Admin > Alerts. Messages outside the app (mail or Slack) are not built.',
      },
      {
        item: '7. Flyway for the market feed',
        detail:
          'The only service whose tables Hibernate changes by itself. On hold until the cloud migration (owner, 2026-12-26), and needed before it. Move its tables out of the schema public, which it shares with portfolio, in the same step.',
      },
      {
        item: '8. Safe with two instances',
        detail:
          'Database locks for the scheduled jobs (for example ShedLock) before a second replica of the market feed. Rate limits and caches in memory then need a decision too.',
      },
      {
        item: '9. Ending a session everywhere',
        detail:
          'Shortened 2026-12-26 (owner): an access token lives 5 minutes, so an ended session works in portfolio and market feed for at most that long. Left: end the session when a refresh token is used twice.',
      },
      {
        item: '10. Smaller clean-ups',
        detail:
          'Done 2026-12-26: the digest marks news as sent only after a channel accepted it, portfolio refuses calls without a token by default, a pipeline on main builds the image once on GitHub (the Mac still builds its own, for its processor), and the longest files are split. No list needs pages today (the longest, the funds, have them). Left: the AI analysis services of the market feed (300 to 450 lines, almost the same steps in each) could share one class, checked with real AI calls; then the web app without zone.js.',
      },
    ],
  },
  {
    title: 'Cloud hosting (later; the app stays on the Mac for now), in this order',
    items: [
      {
        item: '1. Choose the place and the budget',
        detail:
          'One small virtual machine with Docker Compose is the simplest and cheapest; a managed Kubernetes cluster reuses k8s/ but costs more and needs more care. Choose the region (near the users, and where their data may be kept) and a monthly limit with a billing alert.',
      },
      {
        item: '2. Managed PostgreSQL',
        detail:
          "Use the provider's PostgreSQL 16 with daily backups and point-in-time restore, reachable only from the services. One database user per service, not one for all. Move folio_pro with pg_dump and pg_restore, and compare the row counts.",
      },
      {
        item: '3. Finish these first',
        detail:
          'Items 1, 5, 6 and 7 above: backups with a tested restore, containers without root and with memory limits, alerts, and Flyway for the market feed in its own schema. Item 8 before a second copy of any service.',
      },
      {
        item: '4. Domain and https',
        detail:
          "Buy a domain, point it at the server and use automatic certificates (Let's Encrypt). Then add Strict-Transport-Security, set the public address in CORS, APP_PUBLIC_URL and the iOS app, and look again at the X-Forwarded-Proto rule in docker/nginx.conf.template.",
      },
      {
        item: '5. Secrets',
        detail:
          "New passwords, provider keys and token signing keys for the cloud, never the ones from the Mac, kept in the provider's secrets manager. Replace the default admin sign-in and the default database password.",
      },
      {
        item: '6. Close what is open on the Mac',
        detail:
          'Portfolio with ALLOW_ANONYMOUS=false, Swagger pages and /actuator not public, Grafana behind a sign-in and with CSP_FRAME_SRC set to its address, only ports 80 and 443 open.',
      },
      {
        item: '7. Deploy from GitHub',
        detail:
          'The pipelines already publish images to GHCR. Add a deploy job for the cloud with an approval step, deploy by commit tag, and write down and try the way back to the previous image. Keep the Mac as the dev environment.',
      },
      {
        item: '8. Check the provider terms',
        detail:
          'Market data and AI plans can forbid showing data to other people or limit calls per account. Read them, and the privacy page, before anyone outside the household signs in.',
      },
      {
        item: '9. Rehearse, then switch',
        detail:
          'Run the cloud copy beside the Mac for a week, restore a backup there once, run the browser tests against it, then move the users. Only one of the two may run the scheduled jobs.',
      },
    ],
  },
  {
    title: 'Platform and security',
    items: [
      {
        item: 'Enterprise platform gaps',
        detail:
          'Not built yet, in the order worth doing: (1) alerts (Alertmanager: a service down, 5xx above 1%, 95th percentile above 1 second, a scheduled job with no success for a day) and a last-success metric for the jobs; (2) one edge in front of the three services (an API gateway: today nginx routes by path and each service checks the token itself; add rate limiting and the token check at the edge, Spring Cloud Gateway when there is a second public host name); (3) secrets and configuration out of plain Kubernetes secrets (a secrets manager); (4) tracing across the three services (OpenTelemetry) next to the X-Request-ID; (5) database backups with a tested restore; (6) refresh token reuse detection and service-to-service tokens; (7) an audit log of admin actions in one place; (8) a staging environment, a deploy pipeline with rollback, image and dependency scanning; (9) contract tests between the apps and the APIs, and a load test; (10) data retention and delete my data.',
      },
      {
        item: 'Production environment',
        detail: 'The dev environment is Docker Desktop Kubernetes on one Mac. No always-on cluster, shared database or domain yet.',
      },
      {
        item: 'Retention',
        detail:
          'Purge old login_activity lines and ended sessions; keep the sign-in limiter across restarts; trust X-Forwarded-For only from the proxy.',
      },
    ],
  },
  {
    title: 'Quality',
    items: [
      {
        item: 'Light theme on real data',
        detail:
          'The light theme was checked on empty and sample screens. Look at the stock page, sector analysis, IPO, Mutual Funds and a watchlist with rows, and tune any color in styles/_theme.scss. The sector chart palette is fixed for both themes.',
      },
      {
        item: 'Unit tests',
        detail:
          'Every dialog has a spec now. Some dashboard parts and the page components of the watchlists still have little. Coverage is about 78% of statements (the gate is in angular.json).',
      },
      {
        item: 'Dashboard decimals',
        detail:
          'Money on the Dashboard is whole dollars and rupees by design; a per-share price under a dollar or a rupee would lose its meaning. Revisit if penny stocks matter.',
      },
    ],
  },
  {
    title: 'Improvement programme',
    items: [
      {
        item: 'Design tokens, rest',
        detail:
          'Done: the semantic colour, radius, type and spacing tokens (_tokens.scss, docs/design-system.md), every use of the old short names and of the commonest palette colours moved, px radii consolidated to three, and the npm run tokens:check ratchet. Left: about 200 uses of --c-xxxxxx palette names (near duplicates such as the three muted greys to merge, which changes looks slightly, so check each in both themes), then delete the palette names from pages.',
      },
      {
        item: 'Apply the type, spacing and breakpoint scale',
        detail:
          'The scale exists as tokens; existing pages still use 54 different font sizes, free spacing and 11 breakpoints. Move them to the tokens page by page (looks change by a pixel or two), then add the stylelint rule.',
      },
      {
        item: 'Shared components, rest',
        detail:
          'Built in shared/ui/ (app-card, app-dialog, app-badge, app-data-table, app-empty-state, app-error-banner; see docs/design-system.md). Done: every popup (sector, admin, prompt, ETF, crypto, the dashboard dialogs and add to watchlist) is an app-dialog; the simple error messages are app-error-banner; People and recovery uses app-badge. Left: the error messages that sit beside a Retry button, and the old .badge, .chip, .age-badge, .empty-state styles (watchlist table, metric card, scale badge, sectors, register and profile chips) to app-badge and app-empty-state, one screen at a time with its spec.',
      },
      {
        item: 'Lint, rest',
        detail:
          'Done: ESLint (@angular-eslint, template accessibility rules), stylelint (no raw hex) and the token ratchet, run by npm run lint:all in CI. ESLint has no warnings left and npm run lint fails on any (--max-warnings 0); a popup uses appFocusOnOpen (no autofocus) and closes from its backdrop only when the click lands on the backdrop itself. Prettier is done: all code (src, e2e, root .ts) was formatted in one commit and npm run format:check is part of npm run lint:all in CI (npm run format fixes; Markdown, JSON, YAML and the shared dev-standards files are not covered).',
      },
      {
        item: 'axe accessibility checks, rest',
        detail:
          'Done: e2e/accessibility.spec.ts runs axe (WCAG 2.0/2.1 A and AA) on 22 screens in both themes; the colour of filled buttons, badges, the watchlist drop-down and several button names were fixed from its findings. Left, listed in KNOWN in that file: the orange service badge on Admin > Logs and the blue secondary button on Portfolio (light theme, 4.4:1 instead of 4.5:1). Runs as its own CI job in parallel with the smoke tests, with CSS transitions switched off instead of a fixed wait (npm run e2e:a11y). Next: screens with data, open dialogs and the error states.',
      },
      {
        item: 'HTTP error interceptor and data access',
        detail:
          'Done: core/http/http-policy.interceptor.ts retries a GET twice with back-off (300 and 900 ms) on a network failure or a 502, 503 or 504, times a GET out after 45 s, shares one request between identical GETs in flight, and keeps stable reads (feature flags, preferences, registration options, site, symbol and sector lists) for 60 s until any write clears them; core/http/request-id.ts adds Reference: <X-Request-ID>. to a server failure message. Left: httpResource where it fits.',
      },
      {
        item: 'OnPush everywhere',
        detail:
          'OnPush is the default in Angular 22 and no component opts out (none uses Eager); the control flow migration is done (no *ngIf or *ngFor left); the watchlists page and its children keep their state in signals and replace a Set or array instead of changing it in place, and e2e/flows.spec.ts checks star, remove and column reorder in a browser. The remaining RxJS Subjects are switchMap and debounce triggers, kept on purpose; two plain broadcasts (auth.service.ts, watchlist-additions.service.ts) could become signals and httpResource could replace some reads, when those files change.',
      },
      {
        item: 'Splitting big components',
        detail:
          'Done: watchlists.component.ts is about 600 lines; the columns (watchlist-columns-state.ts), the starred stocks (watchlist-favorite-symbols.ts) and the market data loading (watchlist-market-data.ts) are plain classes the page owns, next to the rules without state. Left: @defer for heavy parts below the fold, route preloading for the next page, NgOptimizedImage for the four images.',
      },
      {
        item: 'Lighthouse CI and coverage',
        detail:
          'Lighthouse CI with budgets (LCP under 2.5 s, INP under 200 ms, CLS under 0.1) and a coverage gate raised towards what is reached (78% statements).',
      },
      {
        item: 'Flyway baseline for folio-market-feed-svc',
        detail:
          'Not started: the owner decided on 2026-12-20 to do this later. It uses ddl-auto: update and no Flyway, so the schema can drift. Write a baseline migration from the live schema, then set validate. Needs a dump of the live dev database and the owner go-ahead first; PostgresSchemaIntegrationTest in that repository is the place to prove the baseline on a throwaway PostgreSQL before it goes near live data.',
      },
      {
        item: 'Caffeine caching (all three APIs)',
        detail:
          'Done for page switches per role (accounts), the shared ETF catalog per market (portfolio) and the sector and stock-symbol lists (market feed): @Cacheable with an expiry, @CacheEvict on every writer, hit ratio on the overview dashboard. The mutual fund catalog (plain records, cleared by a sync) and the answers of the IPO page are on Caffeine too; the IPO cache is bounded now (it was a map that could only grow). Left: saved analyses stay uncached on purpose (the app polls them while a job runs); a shared cache (Redis) only if the APIs ever run as several replicas.',
      },
      {
        item: 'One error contract',
        detail:
          'Done in all three APIs: every error is an RFC 9457 application/problem+json body (type, title, status, detail, instance) and also carries message, details and timestamp, which the web app reads (market feed keeps errors too). Spring request errors such as a 415 keep their status instead of becoming a 500, and the two filters (user scope, admin only) use the same body. The web app and the e2e stubs now read detail first, with message only as a fallback. Left: drop message from the APIs once nothing older reads it; list the problem in each OpenAPI file; the iOS app already reads detail.',
      },
      {
        item: 'Resilience4j on provider calls',
        detail:
          'Done in folio-market-feed-svc, the only API with quota-limited providers: one circuit breaker per provider host (a failing provider is refused at once for 30 seconds instead of each call waiting for its timeout), one jittered retry of a GET after a failed connection or HTTP 502, 503 or 504 (never a 429 or a read timeout, so no quota is spent twice), and the Finnhub limiter as a Resilience4j RateLimiter; panels on the providers dashboard. Left on purpose: the quota pauses (Tapetide, Gemini, Groq, FMP, Groww never retries a 429) because a person sees their reason and end time, the durable daily counts, and the serialized fetches. Left to do: a bulkhead (a cap of parallel calls per provider) if load ever needs it, and a decision whether the AI clients should get a circuit breaker with a fallback.',
      },
      {
        item: 'Rate limiting',
        detail:
          'Done with Bucket4j token buckets in memory: the ten AI POST endpoints of the market feed are limited per person (valid token, 6 a minute) and per client address (20 a minute), and the public POSTs of accounts per address (sign in 30, registration 6, recovery 6 a minute), all with 429, Retry-After and the wait in the text; the web app shows that text. The address is the last X-Forwarded-For entry that nginx appended. Defaults are mine and set in application.yml; they were not agreed with the owner, so review them. The portfolio API limits its two CSV imports (watchlists and ETF catalog) per person (valid token, 10 a minute) and per address (30 a minute). Left: a shared store such as Redis if the APIs ever run as several replicas (buckets are per instance), and a per-user limit on accounts endpoints that need a token.',
      },
      {
        item: 'Testcontainers',
        detail:
          'Done in all three APIs: PostgresMigrationIntegrationTest (portfolio and accounts: real Flyway migrations on PostgreSQL 16, Hibernate validates, and in portfolio the H2 test-schema.sql must match the migrations) and PostgresSchemaIntegrationTest (market feed: Hibernate creates every table, nulls first queries run). Tagged postgres: skipped when Docker is not running, and -DexcludedGroups=postgres (or the excludedGroups property in pom.xml) leaves it out if the pipeline gets too slow. SpotBugs and ArchUnit are the next entry.',
      },
      {
        item: 'SpotBugs and ArchUnit',
        detail:
          'Done in all three APIs, both inside mvn verify (so in CI). SpotBugs with FindSecBugs fails the build on a finding of medium confidence or above; accepted findings are in spotbugs-exclude.xml, each with its reason. The first scan found real problems that are fixed: a Basic auth header built without a charset, a dead store, exchange results used without a null check, a SecureRandom created per call, a reader not closed, and three token readers that caught NullPointerException for a missing claim (now checked, with tests). ArchUnit ArchitectureTest holds the rules of the project instructions: controllers do not use repositories, nothing points back up the layers, no transactions on controllers or repositories, no field injection or Lombok where the repo forbids it, names, no layer packages, and in the market feed only RestClientConfig builds an HTTP client. The packages of the market feed that depend on each other in a circle are recorded in src/test/resources/archunit_store, so only a new cycle fails (accounts and portfolio have none, their rule is strict). A request with a line break in its path or parameters is answered 400 (ControlCharacterFilter in the market feed) so nobody can forge log lines. Not done: SpotBugs scans only compiled main code (tests are not scanned), and JSON bodies are not checked for line breaks.',
      },
      {
        item: 'Untangle package cycles',
        detail:
          'folio-accounts-api is done: Account moved to the base package identity and the token types (AuthenticatedUser, Role, AuthProperties, LoginAttemptLimiter) to common.security, and its cycle rule is strict now. The market feed still has cycles (for example ipo and marketdata) recorded in src/test/resources/archunit_store, where only new ones fail. Untangle them the same way, then make that rule strict too.',
      },
      {
        item: 'Pagination (explained, to decide)',
        detail:
          'No list endpoint is paged (two Pageable uses, both in accounts). Add page, size (maximum 200) and sort to the list endpoints that can grow: login activity, sign-ins, favorites per list, portfolio entries, research sectors and saved analyses. Small fixed lists (feature flags, columns, watchlist names) stay unpaged. It changes the response shape, so the web app and the iOS app move together, behind a new /api/v2 path or a page parameter that is optional at first. Not started until the owner decides when.',
      },
      {
        item: 'Virtual threads and the connection pool (explained, to decide)',
        detail:
          'Java 21 can run each request on a virtual thread (spring.threads.virtual.enabled=true), which helps folio-market-feed-svc most because it waits on slow providers. Do it with a tuned Hikari pool (a pool of 10 serves many virtual threads; watch hikaricp_connections_pending), and check queries with EXPLAIN and add indexes for the slow ones. Not started: it needs the SLO dashboard to show before and after.',
      },
      {
        item: 'nginx compression',
        detail:
          'Done 2026-12-26 with gzip. Left: brotli needs a module the stock image lacks, and pre-compressed files (gzip_static on) would save the CPU time.',
      },
      {
        item: 'nginx security headers',
        detail: 'Done 2026-12-26 and checked with the browser tests on every screen. Left: Strict-Transport-Security once there is https.',
      },
      {
        item: 'nginx caching and conditional requests (explained)',
        detail:
          'Hashed assets already have immutable. Still to do: index.html and /architecture/ stay no-cache with an ETag; stable API reads (symbol lists, sector lists) get a short Cache-Control: private, max-age=60 from the backend plus an ETag (Spring ShallowEtagHeaderFilter) so a repeat visit costs a 304. Never cache anything that carries a token in a shared cache: keep private.',
      },
      {
        item: 'SLO alerts',
        detail:
          'Alertmanager with burn-rate alerts (1 hour above 14, 6 hours above 6), sent to a channel the owner picks (mail or Slack). Needs the alert destination decided.',
      },
      {
        item: 'Business metrics',
        detail:
          'Done for AI (2026-12-22, `ai/AiMetrics` in folio-market-feed-svc): request time, wait for a slot, whole-analysis time, outcome and fallback counts, in the Grafana dashboard "Folio Pro AI analysis" and on Admin > Metrics. Still to record: provider pauses, the age of each scheduled job\'s last success, queue depth. They fill the "not measured yet" rows on Admin > Metrics.',
      },
      {
        item: 'Tracing',
        detail: 'Micrometer Tracing with OpenTelemetry, the X-Request-ID as the trace id, shown in Grafana next to the logs.',
      },
      {
        item: 'Web vitals',
        detail: 'Real-user Core Web Vitals sent to a small endpoint and shown on the SLO dashboard (needs a place to store them).',
      },
      {
        item: 'Longer term',
        detail:
          'Service worker (offline shell), i18n (two entries exist in angular.json), a staging environment, and an SLA only when a hosted production environment exists.',
      },
    ],
  },
];

/** Pending work on the iOS app, as of 2026-12-28 (folio-pro-ios `docs/roadmap.md`). */
export const IOS_TODO: TodoGroup[] = [
  {
    title: 'Pending since the web app moved on (accounts)',
    items: [
      {
        item: 'Sign in and registration',
        detail:
          'Against folio-accounts-api: tokens in the Keychain, renewed before the 5 minute expiry (one renewal at a time, a refresh token works once), a Bearer token on every call, the user id from the account id, and a 401 sends the person to Sign in. Then set ALLOW_ANONYMOUS=false in folio-portfolio-api.',
      },
      {
        item: 'Page switches',
        detail: 'Built: tabs, Research rows and the US and India market switches (hidden per role from the accounts service).',
      },
      {
        item: 'Stock screener',
        detail: 'AI filters (sector, industry, size, P/E, ROE and so on) with results that can be saved: not in the app.',
      },
      { item: 'Sign out', detail: 'End the refresh token on the server.' },
    ],
  },
  {
    title: 'Long term, after the web app is complete (on hold until the owner starts it)',
    items: [
      {
        item: 'Your mutual funds: follow the web page',
        detail:
          'On the phone, large, mid and small cap by the companies each fund holds (it still goes by the category), and a yearly return for a SIP without a start date, with a hint for a wrong date, how long each fund is held, and the profit so far in the first year. The web has both since 2026-12-30.',
      },
      {
        item: 'Sell a mutual fund by amount',
        detail:
          'The web popup takes units, an amount in rupees or everything, works out the other figure and shows what stays in the fund (2026-12-31). Sold funds are also followed: worth now, the change since the sale and whether it was good. The split of the fund money is always the latest value of what is still held, and nothing shows more than two decimals. The Mutual funds amount of the India portfolio is the live value of the funds still held, with the typed amount as a choice.',
      },
      {
        item: 'Sell stocks and ETFs, and see their overlap',
        detail:
          'The web has Buy, Sell, a sold table and the split (looking inside US ETFs) and overlap cards in the US and India holdings tabs since 2026-12-31 (stock-sales in folio-portfolio-api, /api/market/us/etf-holdings in folio-market-feed-svc). The phone has none of it yet.',
      },
      {
        item: 'Page access with its own iOS switches',
        detail:
          "Admin > Page access by role has separate iOS switches since 2026-12-30, but the iOS app still follows the web app's. The app has to ask with platform=IOS, its admin screen needs the choice Web, iOS or Android, and an admin sees every page with the hidden ones marked Off for users.",
      },
      {
        item: 'Install on the iPhone again (by 4 January 2027)',
        detail:
          'When the owner asks: the installed copy stops opening on that day. Then try Your mutual funds there with real funds; so far only demo data and stub servers were used.',
      },
      {
        item: 'Two design rules into dev-standards',
        detail:
          'A tap beside a popup closes it, and rows are dragged by holding them: both are only in the iOS copy, and the next sync would overwrite them.',
      },
      {
        item: 'Accessibility checks',
        detail: 'Only trying VoiceOver by hand on the iPhone is left; large text, contrast and cut-off text were fixed on 2026-12-28.',
      },
      { item: 'Another known gap', detail: 'Close one of the gaps listed below.' },
    ],
  },
  {
    title: 'Known gaps and ideas',
    items: [
      {
        item: 'Watchlist columns and order',
        detail:
          'Each phone row shows price and change and the first three other chosen columns, and a table view shows all of them with sorting; reordering stocks inside a list does not exist because the backend has no order for it.',
      },
      {
        item: 'Real data on the simulator',
        detail: "Never looked at the screens with the owner's real data (only demo data and read-only decode checks).",
      },
      {
        item: 'Portfolio targets shared between phone and web',
        detail:
          'Company size, Rebalance and Returns are on the phone since 2026-12-28. Targets, limits and picked sizes are kept on the phone and in the browser separately; sharing them needs folio-portfolio-api to store them per account.',
      },
      {
        item: 'ETFs, web only',
        detail: 'Adding types and ETFs, notes, export. CSV import of types is on the phone for the admin account.',
      },
      { item: 'Crypto, web only', detail: 'Notes.' },
      {
        item: 'Mutual Funds, web only',
        detail: 'The fund house filter inside a category table; for your own funds the card with the overlap of every two funds.',
      },
      { item: 'Admin links', detail: 'No links to the log dashboard or Swagger.' },
      { item: 'Analyses', detail: 'Sectors and industries are added on the web only.' },
      { item: 'Architecture diagram', detail: 'A separate iOS diagram (its sign in, tokens, calls and anonymous mode) is not started.' },
    ],
  },
];
