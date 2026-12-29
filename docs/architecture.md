# Folio Pro architecture

For an architect or developer new to the system: what the parts are, how they talk, where data lives, which rules hold
everywhere, and what is known to be weak. It describes what runs today.

| Looking for | Read |
|---|---|
| The same picture inside the app, with every retry, limit and token rule in tables | Admin > **Architecture** (`public/architecture/index.html`) |
| Why something was decided | [architecture-decisions.md](architecture-decisions.md) |
| What is planned, in order | [long-term-todo.md](long-term-todo.md) |
| Which file or endpoint | [code-map.md](code-map.md), [endpoint-usage.md](endpoint-usage.md) |
| The inside of a service | `docs/architecture.md` in each of `folio-accounts-api`, `folio-portfolio-api`, `folio-market-feed-svc`, `folio-pro-ios` |
| The plan written before the first line of code | [archive/original-plan.md](archive/original-plan.md) (history only) |

## 1. In one minute

Folio Pro tracks US and India investments and researches stocks, sectors, ETFs, IPOs, crypto and mutual funds with AI. It
places no orders and gives no advice. A web app and an iPhone app use the same three Spring Boot services, split by who
owns the data:

- **accounts**: who you are (sign in, sessions, roles, page access, settings);
- **portfolio**: what is yours (holdings, monthly entries, watchlists, favorites, notes);
- **market feed**: what is the same for everyone (prices, fundamentals, AI analyses, symbol lists).

They share one PostgreSQL database but never read each other's tables.

## 2. System context

```mermaid
flowchart LR
    person([Person]) --> web[Web app]
    person --> ios[iPhone app]
    admin([Admin]) --> web
    admin --> ios
    web --> folio[Folio Pro services]
    ios --> folio
    folio --> us[US data<br/>Finnhub, FMP, Nasdaq Trader<br/>Yahoo, Alpha Vantage]
    folio --> india[India data<br/>Tapetide, Upstox, NSE, Groww]
    folio --> ai[AI providers<br/>Gemini, Groq<br/>Claude: paid, off by default]
    folio --> news[News<br/>Finnhub, NewsAPI]
    folio --> notify[Digest notices<br/>Slack, Telegram, WhatsApp]
```

## 3. Containers

What runs, and who calls whom. Every client call enters through one address.

```mermaid
flowchart TB
    browser[Browser<br/>Angular 22] --> nginx
    phone[iPhone<br/>SwiftUI] --> nginx
    nginx[folio-pro-ui<br/>nginx: serves the app, routes /api]
    nginx -->|/api/v1/auth, registration,<br/>accounts, admin, site| accounts[folio-accounts-api<br/>8083]
    nginx -->|every other /api/v1| portfolio[folio-portfolio-api<br/>8081]
    nginx -->|every other /api| feed[folio-market-feed-svc<br/>8082]
    portfolio -.->|public keys, JWKS| accounts
    feed -.->|public keys, JWKS| accounts
    accounts -.->|health of all three| portfolio
    accounts -.-> feed
    accounts --> dbA[(schema accounts)]
    portfolio --> dbP[(portfolio tables,<br/>schema public)]
    feed --> dbF[(market and AI tables,<br/>schemas public, ai_prompts)]
    feed --> providers[Market data, news and AI providers]
    subgraph pg[One PostgreSQL database: folio_pro, on the Mac]
        dbA
        dbP
        dbF
    end
```

| Environment | Address | Routing |
|---|---|---|
| Development | `http://localhost:4200` (`npm start`) | `proxy.conf.json` for 8082; 8081 and 8083 directly with CORS |
| Docker Compose | `http://localhost:8080` | nginx |
| Kubernetes on the Mac, namespace `dev` | `http://localhost:8090` | nginx |
| Production | none yet | — |

The routing order matters: the accounts prefixes are longer than `/api/v1/`, so they win. A new backend path goes into both
`proxy.conf.json` and `docker/nginx.conf.template`.

## 4. Technologies

| Part | Built with | Checked by |
|---|---|---|
| Web app | Angular 22 (standalone, signals, OnPush), TypeScript 6, RxJS 7, SCSS with design tokens | Vitest, Playwright, axe, ESLint, stylelint, Prettier, bundle budgets |
| iPhone app | SwiftUI, Swift 6 concurrency, no third-party packages, XcodeGen | Swift Testing, XCUITest, coverage gate |
| Services | Java 21, Spring Boot 4.2, Spring Data JPA, Caffeine, Bucket4j; Resilience4j in the market feed | JUnit 5, MockMvc, Testcontainers, ArchUnit, SpotBugs, JaCoCo, OpenAPI snapshot |
| Data | PostgreSQL; Flyway in accounts and portfolio, Hibernate `update` in the market feed | Migrations run on a real PostgreSQL in tests |
| Delivery | GitHub Actions, GHCR, Docker, Docker Desktop Kubernetes, self-hosted runner on the Mac | Smoke test through nginx after each deploy |
| Observability | Micrometer, Prometheus, Loki, Alloy, Grafana; `X-Request-ID` on every call | SLO dashboard ([slos.md](slos.md)) |

## 5. Inside the web app

```mermaid
flowchart TB
    route[Route + guards<br/>authGuard, adminGuard, featureGuard] --> page[Page component<br/>features/]
    page --> store[Store or view state<br/>signals]
    page --> ui[Shared parts<br/>shared/ui, shared/components]
    page --> rules[Pure rules<br/>plain .ts files]
    store --> service[Typed service<br/>core/area]
    service --> authI[authInterceptor<br/>adds and renews the token]
    authI --> policy[HTTP policy<br/>retry reads, time out,<br/>share identical reads]
    policy --> api[The three services]
```

- A page never builds a URL or calls `HttpClient`; only services in `core/<area>/` do.
- State lives in signals close to the page. There is no global store library, on purpose.
- Reads are retried and shared. Writes are never repeated automatically; a save queue sends one at a time.
- Folders: [project-structure.md](project-structure.md). Tokens and shared components: [design-system.md](design-system.md).

## 6. Main flows

### Sign in and token renewal

```mermaid
sequenceDiagram
    actor P as Person
    participant W as Web or iPhone app
    participant A as accounts
    participant S as portfolio or market feed
    P->>W: email and password
    W->>A: POST /api/v1/auth/login
    A-->>W: access token (5 min) + refresh token (30 days, works once)
    W->>S: any call, Bearer access token
    S->>S: check signature with the cached public key
    S-->>W: data of the account in the token
    Note over W,A: 30 seconds before the token ends
    W->>A: POST /api/v1/auth/refresh
    A-->>W: a new pair, the old refresh token is spent
```

The accounts service also checks that the session is still active. The other two check only the signature and the expiry, so an
access token of an ended session keeps working there until it expires, at most 5 minutes. That is the price of not
calling accounts on every request.

### A price on a watchlist

```mermaid
sequenceDiagram
    participant W as App
    participant F as market feed
    participant D as PostgreSQL
    participant P as Provider
    W->>F: POST /api/market/us with symbols
    F->>D: read saved values
    F-->>W: values with source and time, plus the symbols being refreshed
    F->>P: refresh stale symbols in the background
    P-->>F: new values
    F->>D: save
    W->>F: ask again while symbols are refreshing
    F-->>W: newer values
```

The person never waits for a provider, and an outage shows older values with their time, never a zero.

### An AI analysis

```mermaid
sequenceDiagram
    actor P as Person
    participant W as App
    participant F as market feed
    participant G as Gemini, then Groq
    P->>W: open a stock
    W->>F: GET analysis
    F-->>W: the saved analysis, or none
    P->>W: Fetch AI
    W->>F: POST analysis?provider=AUTO
    F-->>W: 202 at once
    F->>G: prompt + data (background)
    G-->>F: JSON answer
    F->>F: check it against the content type, save it
    W->>F: GET until nothing is pending
    F-->>W: finished analysis
```

Opening a page never spends AI quota. One analysis is kept per subject and shared by everybody, so it must never contain
personal data.

### From commit to the dev cluster

```mermaid
flowchart LR
    push[Push to main] --> checks[Docs check, lint, build,<br/>unit tests, coverage]
    push --> smoke[Playwright, every<br/>screen and flow]
    push --> axe[axe accessibility,<br/>two halves]
    checks --> passed{All passed}
    smoke --> passed
    axe --> passed
    passed --> ghcr[Publish to GHCR]
    passed --> runner[Self-hosted runner<br/>builds on the Mac]
    runner --> k8s[Kubernetes, namespace dev]
    k8s --> verify[Smoke calls through nginx]
```

A push with only documentation stops after the docs check. The services do the same with two jobs side by side: tests with coverage, and SpotBugs. Pull requests never reach the deploy job.

## 7. Who owns which data

```mermaid
flowchart LR
    subgraph accounts[accounts: Flyway, own schema]
        a1[accounts, roles, sessions]
        a2[page access, preferences, site settings]
    end
    subgraph portfolio[portfolio: Flyway, schema public]
        p1[entries, holdings]
        p2[watchlists, favorites, order]
        p3[ETF and crypto catalogs, notes]
    end
    subgraph feed[market feed: Hibernate update, schema public]
        f1[provider cache, symbols]
        f2[AI analyses, prompts, raw answers]
        f3[sectors, mutual funds, news history]
    end
    a1 -. account id, no foreign key .-> p1
    f3 -. sector and fund keys, no foreign key .-> p2
```

- A service changes only its own tables and gets anything else over HTTP.
- US and India money is never converted or added together.
- Values from outside carry their source and time. A missing value is empty, never zero.
- The browser keeps only the session, the last market per page and the theme. The iPhone keeps the session in the Keychain
  and offline copies of reads.

## 8. Rules that hold everywhere

| Concern | Rule |
|---|---|
| Identity | The person is the account in the token, never an ID from the request. Roles are enforced by the services; the apps only hide. |
| Errors | RFC 9457 `application/problem+json` from all three services; the apps show `detail` or the request ID. |
| Provider trouble | Circuit breaker per host, one retry for a GET, never after a 429. A quota pause is visible with its reason and end. |
| Overuse | Rate limits per person and per address on AI calls, sign in, recovery and imports. |
| Caching | Rarely changing lists only, in memory, cleared by every write. One instance per service is assumed. |
| Browser protection | nginx sends a Content-Security-Policy: scripts only from the app's own origin, plus the hashes of the two inline scripts of `index.html`, which the image build writes. A new outside origin, inline script or frame needs a change in `docker/nginx.conf.template`. |
| Known vulnerabilities | Dependabot proposes updates weekly; `security-scan.yml` fails on a high or critical finding that has a fix. Nothing merges by itself. |
| Tracing a problem | Search Grafana for the `X-Request-ID` ([logs.md](logs.md)). |
| Contracts | Each service commits its OpenAPI document; a test fails when code and document differ. |
| Structure | ArchUnit fails the build on a layer break or a new package cycle. |

## 9. Known weak points

Checked in the code and on the dev cluster on 2026-12-26. The work is ordered in [long-term-todo.md](long-term-todo.md),
"Architecture review".

| Weak point | Why it matters |
|---|---|
| The nightly backups are on the same disk as the database | A lost or broken Mac loses both; copy one elsewhere now and then |
| The market feed's tables are changed by Hibernate `update`, in the schema `public` that it shares with portfolio | Schema changes are not reviewed, repeatable or reversible, and only names keep the two services' tables apart |
| Rate limits, caches and scheduled jobs assume one instance | A second replica would run every job twice |
| Alerts show only inside the app | Nobody is told while the app is closed or the Mac is off |

## 10. Keeping this current

Change this file in the same commit as a new or removed service, technology, main flow, data owner or rule of section 8.
Smaller changes (an endpoint, a retry number, a job time) go into `public/architecture/index.html` only. New decisions go at
the end of [architecture-decisions.md](architecture-decisions.md).
