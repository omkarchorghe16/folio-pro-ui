# Folio Pro (WealthPilot)

Angular 22 front end for a personal wealth and market-research workspace: a dark, charcoal UI with blue
highlights and warm-yellow accents.

The **dashboard**, the **Portfolio** page, the **Sectors**, **ETFs**, **Crypto** and **Mutual Funds** pages and the **US and India watchlist pages** use real backend data. Every other screen
(stock screener, IPO, profile, settings) still shows mock data from
`core/portfolio/wealth.service.ts`. Login is a UI prototype only; there is no authentication, and every
backend call acts as user `1`. Nothing on any screen is investment advice.

## Quick start

Run commands in this folder. IntelliJ users can click ▶ beside the start command below the table, or pick the run
configuration named in the table. A new machine needs the [one-time setup](#start-everything-with-one-click) first.

| I want to | URL or command | Details |
|---|---|---|
| **Start everything** | `bash scripts/folio-pro.sh start k8s` | Database, UI, both APIs and log viewer on Kubernetes; rebuilds from your local folders. IntelliJ: **Start All (Kubernetes)** |
| **Stop everything** | `bash scripts/folio-pro.sh stop k8s` | Scales to 0, deletes nothing. A later push starts that service again. IntelliJ: **Stop All (Kubernetes)** |
| **Open the app** | http://localhost:8090 | Kubernetes |
| **Open the logs** | http://localhost:3000/d/folio-logs | Grafana: user `admin`, password `admin` ([change it](#logs)) |
| Follow logs in a terminal | `bash scripts/folio-pro.sh logs k8s` | Add `errors` for warnings, errors and failed requests only |
| Redeploy the log viewer | `bash scripts/deploy-local-logging.sh` | After changing `k8s/logging/` or `.env`; the pipeline does not deploy it |
| Check what is running | `kubectl get pods -n dev` | Every pod should show `1/1 Running` |
| Portfolio API Swagger | http://localhost:8090/swagger-ui.html | |
| Market feed Swagger | `kubectl port-forward -n dev service/folio-market-feed-svc 8082:80` | Then open http://localhost:8082/swagger-ui.html |
| Start with Docker Compose | `bash scripts/folio-pro.sh start docker` | App on http://localhost:8080. IntelliJ: **Start All (Docker Compose)** |
| Stop Docker Compose | `bash scripts/folio-pro.sh stop docker` | IntelliJ: **Stop All (Docker Compose)** |
| Start only the database | `npm run db:start` | PostgreSQL `folio_pro` on `localhost:5432`. IntelliJ: **Start Local Database** |
| Develop the UI | `npm start` | http://localhost:4200; needs both APIs on 8081 and 8082 ([running locally](#running-locally)) |
| Check the UI before a push | `npx ng build` and `npm test` | Backends: `mvn test` in their folders |
| Deploy a change | push or merge to `main` | Only that repository is redeployed, in about 2–3 minutes |
| Pipeline runs | [UI](https://github.com/omkarchorghe16/folio-pro-ui/actions) · [portfolio API](https://github.com/omkarchorghe16/folio-portfolio-api/actions) · [market feed](https://github.com/omkarchorghe16/folio-market-feed-svc/actions) | [Setup and requirements](#deploy-from-github-to-docker-desktop-dev) |
| Pause automatic deploys | `gh variable set KUBE_DEPLOY_ENABLED --body false` | Per repository, run in its folder; `true` turns them on again |

```bash
bash scripts/folio-pro.sh start k8s
```

## Logs

**[Open the dev logs](http://localhost:3000/d/folio-logs)** — the UI and both APIs on one page (Kubernetes setup). The
**Admin** page links to it too, with ready-made links for errors only, warnings only, all lines and each app, and a search box.

Sign in as `admin` with the password `admin`. If Grafana asks for a new password, choose **Skip**; a password changed
in Grafana is overwritten by the next deploy. To use another one, set `GRAFANA_ADMIN_PASSWORD` in the git-ignored
`.env` file (copy `.env.example`) and run `bash scripts/deploy-local-logging.sh`.

The default is for local development only: Docker Desktop also publishes port 3000 to your local network, so on a
shared network anyone who tries `admin` can read the logs.

| On the page | Use it to |
|---|---|
| **App** | show one app or all three |
| **Search** | find a request ID (`X-Request-ID`) or any text; it filters every panel |
| Time range (top right) | look back up to 7 days, including logs from before a redeploy |
| **Warnings and errors over time** | see when failures started; drag across the bars to zoom in |
| **Errors**, **Warnings**, **All logs** | read the lines; stack traces stay with their error |

`start k8s` deploys the viewer ([Grafana](https://grafana.com/oss/grafana/) with Loki and Alloy, in `k8s/logging/`);
`bash scripts/deploy-local-logging.sh` deploys it alone. The pipeline does not deploy it. GitHub shows the link too, but
it only works on the Mac that runs the cluster.

The same logs in a terminal:

```bash
bash scripts/folio-pro.sh logs k8s          # all three apps, last hour, then live
bash scripts/folio-pro.sh logs k8s errors   # only warnings, errors with stack traces and failed requests
```

Use `docker` instead of `k8s` for Docker Compose. Both backends log every request with its status and an ID in
brackets, which is also the response's `X-Request-ID` header (browser developer tools → Network). To see everything
one request did, run `kubectl logs -n dev deployment/folio-market-feed-svc | grep <id>` (or `folio-pro-api`).
These terminal commands show only the running pods' logs; the log page keeps older ones.

## Screens

| Route | Screen | Data |
|---|---|---|
| `/login`, `/register` | Sign-in / sign-up prototype | none (not connected) |
| `/dashboard` | Dashboard: summary cards and Portfolio allocation | live: folio-portfolio-api (monthly entries) |
| `/portfolio` | **Portfolio**: All portfolios tables, Stocks & ETFs by sector, US and India stocks & ETFs | live: folio-portfolio-api (monthly entries, holdings) + Finnhub, FMP and Upstox prices via folio-market-feed-svc |
| `/stocks` | Stock screener | mock |
| `/stock/{us\|india}/{symbol}` | **Stock analysis** of one stock, opened from the search box in the top bar | live: saved market values, your watchlists and the saved or new Gemini and Groq analysis |
| `/crypto` | **Crypto** (US only): the user's coins grouped by type, with AI analysis of a coin or a group | live: folio-portfolio-api (own tables `crypto_*`, V22) + saved Gemini and Groq analyses from folio-market-feed-svc |
| `/mutual-funds` | **Mutual Funds** (India): every fund Groww lists by type and category, top funds and fund houses, each fund's details, and AI analysis of a category or a fund | live: folio-market-feed-svc's own tables `mf_*` (synced from Groww's internal API; `/api/mutual-funds`) + favorites and order in folio-portfolio-api (`mutual_fund_*`, V23) |
| `/etfs` | **ETFs**: US and India ETFs grouped by type, with AI analysis of a type or a single ETF (Gemini or Groq, with Listen) | live: folio-portfolio-api (own tables `etf_*`, V20) + saved Gemini and Groq analyses from folio-market-feed-svc (`/api/etf-types`, `/api/etfs`) |
| `/ipo` | **IPO Screen**: US and India IPOs by status, with details of the picked one | live: folio-market-feed-svc (Finnhub calendar for the US, Upstox lists for India, saved Gemini and Groq analyses) + favorites and order in folio-portfolio-api |
| `/watchlists/us` | **US watchlist** (`/watchlists` redirects here) | live: folio-portfolio-api + combined Finnhub and FMP data from folio-market-feed-svc |
| `/watchlists/india` | **India watchlist** | live: folio-portfolio-api + combined Upstox and Tapetide data from folio-market-feed-svc |
| `/sectors` | **Sectors**: US and India sector lists with AI analysis | live: folio-market-feed-svc (saved Gemini and Groq analyses) + favorites and sector order in folio-portfolio-api |
| `/profile`, `/settings` | Profile and settings | mock |
| `/admin` | Edit the AI prompts; run scheduled jobs and other backend calls on demand | real (8081, 8082) |

### Stock search and stock analysis

The search box in the top bar matches a ticker or company name against the US (Nasdaq Trader) and NSE stock lists, ETFs
left out. Pick with the mouse, or the arrow keys and Enter. The page shows the price, today's and the 52-week range, the
figures saved for the stock, the watchlists that hold it, research links and the AI analysis. The analysis is the one of
the watchlists' **AI** button (table `stock_ai_analyses`): a saved one is shown without calling any AI; only when none is
saved is Gemini asked (Groq if Gemini fails). Its prompt is the **Stock** prompt on the Admin page. A ticker that no list,
watchlist or provider knows is not analysed.

### Admin page

Opened from **Admin** in the right-hand rail. **AI prompts** at the top has one card per analysis prompt, grouped as Stocks (stock, sector, IPO), ETFs (ETF, ETF type), Mutual funds
(category, fund) and Crypto. Each card's **Edit** button opens a popup with the prompt in use, to edit, save (the popup closes once
the save is done)
or delete (`/api/prompts` in folio-market-feed-svc). A save goes to the database (`ai_prompts.prompts`) and, when the
service runs from its sources, to `src/main/resources/research/prompts/*-prompt.txt`; the database wins. In Docker and
Kubernetes only the database is written. Delete removes the saved prompt and puts the file's earlier text back. A change
applies to new analyses; saved ones change with **Fetch new**. There is no login, so anyone who reaches the app can edit
the prompts. **Logs (Grafana)** opens the [dev logs](#logs) in a new tab:
for all apps the whole dashboard, **Errors only**, **Warnings only**, **Normal logs (all lines)**, errors of the last 24
hours and the last 7 days; the same links for each app (`folio-pro-ui`, `folio-pro-api`, `folio-market-feed-svc`); a
**Search logs** box for a request ID (`X-Request-ID`) or any text; and the terminal commands (`folio-pro.sh logs …`,
also for Docker Compose, whose logs Grafana does not collect). The links are built in `src/app/core/admin/log-links.ts`
from `environment.logsBaseUrl` (`http://localhost:3000`) and the dashboard's `app` and `search` variables and panel ids
(`k8s/logging/folio-logs-dashboard.json`); keep them in step. **API documentation** below links each service's Swagger UI
(`http://localhost:8081/swagger-ui.html`, `http://localhost:8082/swagger-ui.html`) and OpenAPI JSON
(`/v3/api-docs`). They open in a new tab on the service's own host, not through the dev proxy, so "Try it out"
sends requests straight to that service. The links are in `API_DOCS` (`src/app/core/admin/api-docs.ts`) and
use `environment.apiBaseUrl` and `environment.marketFeedDocsBaseUrl`.

Below that, each card runs one backend call and shows the HTTP status, time
and response body. Scheduled jobs (all in folio-market-feed-svc; folio-portfolio-api has none): daily news
digest (`POST /api/digest/run`, asks for confirmation), NSE symbol sync (`POST /api/india/nse/sync`), US symbol
sync (`POST /api/us/nasdaq/sync`), mutual fund sync from Groww (`POST /api/mutual-funds/sync`, asks for
confirmation). Other actions: mutual fund sync status, health checks for both services. To add a call, add an entry
to `ADMIN_ACTIONS` in `src/app/core/admin/admin-actions.ts` (and its path prefix to `proxy.conf.json` if it
is a new 8082 path).

### Dashboard and Portfolio page

US (USD) and India (INR) are separate everywhere and never converted or added together. The dashboard shows the
summary cards and Portfolio allocation; the **Portfolio** page (`/portfolio`) shows All portfolios, Stocks & ETFs by
sector and the US and India stocks & ETFs tables. The growth charts are not shown at the moment.

- **Portfolio entries** (summary cards and Portfolio allocation on the dashboard, All portfolios on the Portfolio page): every **Edit** opens the same popup for
  that country. Enter *Invested* (total cost still held) and *Current value* for
  each asset type; there is no month or year to pick. Amounts are stored as the current calendar month, and
  *Monthly return* uses those monthly snapshots. Earlier months stay saved but cannot be edited here. **＋ Add asset type** adds your own type and every type name can be edited; new and renamed types
  are kept per country. **＋ Sub asset type** adds any number of named entries (Home, Rental
  flat, …) under an asset type, which then shows their total; an asset type has either its own amounts or
  sub asset type amounts. Types are never deleted: **Hide** keeps them in saved months and leaves them out of new ones,
  and **Show hidden types** brings them back. In a new calendar month the popup is filled in from the latest saved amounts. Saving replaces
  that country's current month and stores the types in one request (`PUT /api/v1/users/{userId}/portfolio-entries/{US|India}/months/{yyyy-MM}`); totals,
  allocation, profit and monthly return come from `GET …/portfolio-entries/{US|India}/summary`.
- **Portfolio allocation**: **View** opens a popup with every asset type and sub asset type of that country
  (invested, current value, profit, share of the country's value) and **Edit** and a trash icon on each row.
- **Delete** (trash icon in the View and Edit popups; immediate after a confirm in View, with Save in Edit) removes the
  current amounts of an asset type, with its sub asset types, or of a sub asset type, and hides it. The API has no type
  delete, so earlier months keep their amounts and **Show hidden types** brings the type back.
- **All portfolios**: one table for the US and one for India. Asset type rows show the number of their sub asset types;
  sub asset type rows below them are muted, with a ↳ and an empty *Asset type* cell. An asset type with sub asset types
  is their total, so it has no **Edit** (here and in View); its sub asset types do.
- Net worth is green when it is more than invested and red when it is less; Total profit and Monthly return follow their
  sign.
- *Monthly return* is the change in profit divided by the previous calendar month's value, so new money is not
  counted as a gain. It is `—` without the previous month. Realized profit from sales is not tracked, and an asset
  added with an existing gain counts that gain in the month it is added.
- **Stocks & ETFs portfolio by sector** (US and India side by side, above the stocks & ETFs tables and from the same rows): money and
  percentage per sector, largest first; a sector opens to its stocks. *Invested* (quantity × average cost) or *Current
  value*. Holdings without a quantity (or, for current value, a price) are named and not counted.
- **US / India stocks & ETFs portfolio**: **＋ Add** searches tickers and company names in a dropdown (NSE or US symbol
  directory, as on the watchlist pages). **Sector** has a separate list per country from table
  `sectors` (`GET /api/sectors?market=US|INDIA`, 8082; fill it with `scripts/seed-sectors.sql` there). The sectors a stock
  is in come from `GET /api/stocks?ticker=` (8082) for the US and the user's India watchlists (8081) for India. A default is filled in. ETF: the sector it was listed under
  first in our own list, or `ETF` for a US ETF in none. US stock: the sector of its FMP profile. India stock: the sector
  in our own list. A stock in several sectors (`TOP` not counted) has its industry instead (FMP; India: the saved Tapetide
  profile), or the sector it was listed under first when there is no profile. The sector can be changed or left empty. Symbol, sector, quantity and average cost are saved in 8081
  (`/api/v1/users/{userId}/stock-holdings/{US|India}`); the browser adds prices from `POST /api/market/us` (US), and
  `POST /api/market/india` (India) and calculates value and profit (`holding-calculations.ts`). US prices
  are the saved ones at first; the page asks again while folio-market-feed-svc refreshes those older than 15 minutes.
  India prices show saved values first, then live ones, and reload
  every 60 seconds while the tab is visible and NSE is in normal hours. Quantity is optional. Holdings without a
  price or quantity show `—` and are left out of the totals; profit % needs only the price. These widgets are a detailed breakdown and are not included in net worth.

### Sectors page

- **US** and **India** are separate sector lists with separate saved analyses. The starter lists come from
  folio-market-feed-svc; the **＋** button beside the filter adds a missing one for the shown market. Sectors cannot be changed or removed.
- The ☆ beside a sector marks it as your favorite (★). Favorites are listed first, then the other sectors, each A to Z.
  They are saved per user and market in folio-portfolio-api
  (`GET`/`PUT /api/v1/users/{userId}/favorite-sectors/{us|india}`); without it the list still works and the stars are off.
- Drag a sector by its **⠿** handle (mouse, pen or finger), or focus the handle and press **↑**, **↓**, **Home** or
  **End**, to arrange the list. Favorites and other sectors are arranged separately; the star moves a sector between
  them. Escape cancels a drag. The order is saved per user and market
  in folio-portfolio-api (`GET`/`PUT /api/v1/users/{userId}/sector-order/{us|india}`); without it the list is A to Z and
  cannot be rearranged. New sectors come last, a filtered list cannot be rearranged, and industries stay A to Z.
- Picking a sector also lists its **industries** under it in the left list. An industry opens its own report in the same
  panel, with a *Sector › Industry* line and **← Back**; the sector name goes back too. Industry cards in a sector
  report open it when their name matches a listed industry (new analyses are asked to use those names). Industry reports
  work like sector reports (saved first, AI only when nothing is saved or on **Fetch new**, separate per market, listen,
  PDF and age) but are shorter: no outlook sections. **＋ Add industry** adds a missing one; none can be changed or
  removed.
- Picking a sector shows its saved analysis. A sector with none is sent to Gemini, and to Groq if Gemini gives nothing.
- **Gemini analysis** and **Groq analysis** switch between the two saved versions (✓ means saved). Picking one that has
  nothing saved asks that provider. **↻ Fetch new** replaces the shown provider's analysis; if it fails, the saved one
  stays.
- An analysis has an overview, key figures, market size, segment shares and industry growth charts, industries, a value
  chain diagram, companies, growth drivers, risks, SWOT and developments. The service saves it as JSON and the app
  draws it; sections without data are left out.
- Beside the name of the shown report, the age of its saved analysis is shown (such as *2 weeks old*): green under 7
  days, amber under 30, red from 30 days with *Fetch new recommended*, with the date it was last updated. The left list
  shows names only.
- A menu (*Overview*, *Charts*, *Industries*, … *Outlook*) stays on top while the report scrolls, marks the section being
  read and jumps to a picked one. The whole report is always shown, so scrolling alone works too.
- **⬇ Download PDF** opens the browser's print dialog; choose **Save as PDF** as the destination. The PDF holds only the
  report, on white, with the sector, market, age and AI notice; the suggested file name is
  `Sector_Market_Provider_Date`.
- Each company ticker is compared with the official US or NSE symbol list: **✓** matches, **⚠ Listed as …** when the
  ticker belongs to another company, **? Not in the symbol list**. Only the name and ticker are checked, not figures.
  Foreign listings show as not listed, and an unusual spelling of a name can raise a false warning. Listen reads the
  warnings too.
- **🔊 Listen** at the top reads the shown analysis aloud, highlighting where it is (an outline around the card or row,
  a tint on the sentence and a marked, underlined word; the page scrolls along; voices that do not report words, such
  as some online Chrome voices, show the sentence only), with **Pause**, **Resume**, **Stop**, a speed of 1×, 1.25× or 1.5× (kept in the browser) and the share read so far.
  It reads the text and tables; charts and the value chain diagram are skipped. The browser's own voice is used (Indian
  English for India when the device has it), so it costs nothing; depending on the chosen voice, the browser may send the
  text to its vendor. Switching sector, provider or page stops it.
- A Gemini analysis also has competition sections (country shares, Five Forces, competitor positions, typical
  profitability, costs), outlook sections (life cycle, demand drivers, regulation, opportunities, risk map, cycle
  position and a sector dashboard) and **All stocks by size**: up to 10 large, mid and small cap stocks each, with their
  weight in the sector, market cap, P/E, ROE, revenue growth and dividend yield. A single ETF's Gemini analysis has the
  same table with weights in the ETF, and an ETF type's with weights in a typical ETF of the type. These figures are AI estimates, not live data, and the lists are not complete.
  Writing a sector analysis takes four requests and can take several minutes. Groq writes the main sections only, and
  older saved analyses lack the extra ones until **Fetch new**.
- Buttons look the same on every page (`src/styles/_buttons.scss`): solid blue for the main action, solid grey for the
  rest.
- The Sectors, ETFs and watchlist pages show the favorites as buttons above the page's content. A button opens its
  item and marks it in the list on the left, and picking it there marks the button. Drag a button (or use the arrow
  keys, Home and End) to change the order, which is saved in the database. It is the same order as the list's, so on
  the ETFs page the type moves there too. On Sectors and ETFs, picking something after scrolling down brings its title
  back into view.
- AI analysis cards flow down columns (`src/styles/_analysis-layout.scss`), so cards of different lengths leave no
  holes, and a long list or table scrolls inside its card; print and PDF show everything.
- It needs API keys in folio-market-feed-svc (see its README, *Sector research*). The free tiers have no live web
  search, so every figure is an AI estimate from training data and can be outdated or wrong.

### Watchlist pages

- Opens with a watchlist already selected (US: `TOP`; India: the first in the list) and loads its stocks.
- The star in a table row marks a favorite **stock** for every list of that market
  (`PUT /api/v1/watchlists/{us|india}/favorite-symbols/{symbol}`); the **Favorites** view collects them. Favorites
  kept in the browser by earlier versions move to the database on the next visit.
- Favorite watchlists are pinned above the table as chips. Drag a chip (mouse, pen or finger; Escape puts it back), or
  focus it and use the arrow keys, Home and End, to change the order of the favorites. The order is saved at once (the
  same order as in the dropdown, where the other lists keep their places) and is put back, with a message, if saving fails.
- Dropdown lists every watchlist in **your own order**. Drag a list by its ⠿ handle (mouse, pen or finger; Escape
  cancels), or focus the handle and press ↑ ↓, Home or End. The order is saved per user and market in
  folio-portfolio-api (`watchlists_*.sort_order`, `PUT /api/v1/watchlists/{us|india}/order`) and comes back the next time;
  if saving fails the list goes back and says so. Until you arrange the lists, starred lists come first, and new lists
  go last. Starring a list does not move it, so the dropdown stays where you are scrolled. The handles wait while the
  filter box has text. The star saves to the backend. A filter box
  at the top of the open dropdown has focus, so typing narrows the list to names containing the text (any
  case); typing on the closed dropdown opens it with that letter. Enter opens the first match, Escape closes.
- Table columns are chosen under **Edit columns** and saved per user (shared by both pages). The India
  page adds India-only columns (NSE/BSE codes, cap category, promoter holding, ROCE, growth, analyst
  ratings, pros/cons, …).
- All stocks of the selected watchlist are listed on one scrolling page (no pagination); the backend
  returns every watchlist and item in one response.
- US data (watchlist and dashboard): one endpoint, `POST /api/market/us`, returns each stock already merged by
  folio-market-feed-svc from Finnhub (prices, ratios) and FMP (company details, volume, ETF data; saved profiles are
  reused for 21 days). Saved values show at once; the service refreshes stale ones in the background, the list you are
  viewing first, and the page asks every 5 seconds until it is done (up to about 15 minutes). The optional **Price
  source** and **Price last updated** columns ("Last updated" group) show where each price comes from.
- India data (watchlist and dashboard): one endpoint, `POST /api/market/india`, returns each stock already merged by
  folio-market-feed-svc from Upstox (live quotes, key ratios) and Tapetide (profiles). Saved values show at once; the
  service refreshes quotes older than 50 seconds, and Tapetide profiles and Upstox ratios older than a day, and the page
  asks every 5 seconds until it is done. Price and the day's values come from whichever of the two is newer; P/E, P/B,
  ROE, ROA and ROCE from Upstox when saved after the Tapetide profile; market cap, growth, analyst ratings and so on
  from Tapetide's last saved profile. ETFs have no company ratios.
- While folio-market-feed-svc has paused Tapetide (quota used up, plan expired or token rejected;
  `GET /api/india/tapetide/status`), a short generic notice above the table says that company details show their last saved
  values and when they refresh (the provider's own message is not shown). The optional **Price source**, **Price last updated** and **Last updated** (India fundamentals) columns ("Last updated" group in **Edit columns**) show when each row's numbers were saved. In **Edit columns**, drag a selected column by its ⠿ handle, or focus the handle and use the arrow keys, Home and End, to change the column order.
- India page: ETF rows have a soft violet tint and an **ETF** tag, and are always listed after the stocks
  (the column sort applies within each group). ETFs are recognised from NSE's ETF list
  (`GET /api/india/nse/symbols?type=ETF`, loaded once), a Tapetide stock type of ETF, or an ETF-style ticker.
- US page: ETF rows get the same violet tint and **ETF** tag and are also listed after the stocks. ETFs are
  recognised from the US symbol directory (`GET /api/us/nasdaq/symbols`, loaded once; it also gives Google Finance each
  row's listing exchange) or
  FMP's `isEtf` profile flag, which also sets *Asset type* to ETF.
- Every column header sorts (▲ ascending, ▼ descending, off). Each watchlist opens sorted by market
  cap, largest first. Market cap (and the other amount columns) is shown as T / B / M in dollars on the US list and in crores with Indian digit grouping on the India list (for example ₹8,12,400 Cr), never as rupee trillions; Change % has two decimals.
- The **Name** column links to the company's own website (from the FMP or Tapetide profile, new tab);
  it stays plain text until the profile loads or when the profile has no website.
- **Company description** column: a document icon opens the description (tooltip "View description"; not shown for ETFs, which have none worth opening), an **AI** (sparkle) icon (also on ETF rows, which open the ETF
  analysis), plus
  research links that open in a new tab, each drawn as the site's own icon with its name as the tooltip, so the column
  stays narrow. The icons are saved in `public/site-icons` and are the sites' favicons; the order is — US: Yahoo Finance,
  TradingView, Finviz, Google Finance, Google image search (a search for the ticker plus the asset name, e.g.
  `NVDA NVIDIA Corporation business products services images photos`); India: TradingView, Screener, Finology, Google
  image search (ETF rows show ETF Screen, `https://etfscreen.in/etf/{symbol}`, in place of Finology, plus Zerodha,
  `https://zerodha.com/markets/etf/NSE/{symbol}`). To change a site or its icon, edit `shared/utils/research-links.ts` and the file; the ETFs page shows the same list.
- On an ETF row the **AI** icon opens the same analysis as the ETFs page (saved in `etf_fund_analyses` with
  `research/prompts/etf-analysis-prompt.txt`, or the prompt saved on the Admin page). A saved analysis is shown at once;
  when there is none, Gemini (Groq if it fails) is asked straight away.
- On a stock row the **AI** icon (US and India) opens a popup with an AI analysis of the company (`StockAnalysisComponent`,
  `/api/stocks/{us|india}/analysis` on folio-market-feed-svc). The ticker, company name, country (from the market), sector
  and industry go to the editable prompt `research/prompts/stock-analysis-prompt.txt`. A saved analysis is read from table
  `stock_ai_analyses` (one row per market, ticker and provider) and shown with its **Last updated** date without calling
  any AI; only when nothing is saved is Gemini asked (Groq if Gemini fails), and the answer is saved for next time.
  **↻ Fetch new** runs the prompt again on purpose; the Gemini / Groq buttons switch between the saved analyses.
- **52-week range** (Technical group in **Edit columns**, US and India, stocks and ETFs) is one line instead of two
  numbers: a red dot at the left end is the 52-week low, a green dot at the right end the high, and the white dot is today's
  price; the low and high figures are written under the ends in red and green. Hover for the sentence; screen readers read it. It sorts by where the price sits in the range, and shows — when the low, the high or
  the price is missing. The **52-week high** and **52-week low** number columns are still available.
- **IPO Screen** (`/ipo`) is laid out like the Sectors page: **US** or **India**, the IPOs of the picked status on the left
  (US: Expected, Priced, Filed, Withdrawn from Finnhub's calendar; India: Upcoming, Open now, Closed, Listed from Upstox,
  filterable to Mainboard or SME), the picked IPO on the right. It opens on the first status that has IPOs, and a filter
  box narrows a status by name, symbol or industry. The detail shows a plain-words timing line ("Bidding opens in 2 days"),
  price range, issue size, subscription, lot size and the least you must invest (India), the listing price and gain, the
  latest price of a listed IPO, the bidding and allotment timeline, the registrar, the company profile and latest quote
  (US), and links to the prospectus (RHP and DRHP for India, SEC filings for the US). The calls are
  `GET /api/ipo/us`, `/api/ipo/us/{symbol}`, `/api/ipo/india?status=` and `/api/ipo/india/{id}`; a status that
  fails to load is named and the others still show. Below the details, **AI analysis** shows the saved Gemini or Groq
  analysis of the IPO (summary, how it earns, key numbers, use of proceeds, strengths, risks with levels, listed peers and
  valuation, red flags, a checklist for the prospectus, and a risk level). It never calls an AI provider by itself: pick
  Gemini or Groq, or **Fetch new**, to write one, which uses their free quota and takes a minute or two. The wording of the
  question is the owner's file `research/prompts/ipo-analysis-prompt.txt` in `../folio-market-feed-svc`. **Listen** reads the
  saved analysis aloud with the browser's voice, highlighting the sentence and word, with the same speed choice, pause and
  stop as on Sectors (the Sectors audio component is reused).
  Each IPO row has a **star** and a **drag handle**, as on Sectors: favorites are listed first under their own heading, and
  the order (drag the handle, or press the up and down arrow keys, Home or End on it) is kept within the favorites or the
  others. Both are saved per user and market in folio-portfolio-api (`GET`/`PUT /api/v1/users/{userId}/favorite-ipos/{us|india}`
  and `/ipo-order/{us|india}`, V19), by the IPO's id, so they apply in every status tab. Without a saved order the list is
  by date. The order cannot be changed while a text filter is typed or while a status failed to load, and **Reset to date
  order** removes it.
- **Mutual Funds** (`/mutual-funds`, **Mutual Funds** in the top bar) is India only and laid out like the Crypto page. On the
  left: a filter (category or type name), **Top funds and fund houses** (the landing view), the user's **favorite categories**
  and **favorite funds**, then the **fund types** (Equity, Debt, Hybrid, Commodities, Other), each opening its **categories**,
  each opening its funds (largest first, or in the user's order). Categories (within their type) and funds (within their
  category) have a **drag handle** (or the arrow keys, Home and End) and a **star**; order and favorites are saved at once in
  folio-portfolio-api (V23). The main area shows: the **landing view** (favorite funds, top 10 funds by size, top 10 fund houses;
  a fund house opens a table of its funds); a **category** (its fund table with search, fund house filter, sort by size, 1/3/5
  year return, expense ratio or name, 25 per page, then its **AI analysis**); or a **fund** (NAV, size, expense ratio, returns
  against the category average with rank, risk ratios, exit load, minimum SIP and lumpsum, lock-in, benchmark, managers, fund
  house, Direct and Regular plans, asset and sector allocation donuts added up from the holdings, the holdings table, then its
  **AI analysis**; **Back** returns). The AI analyses work like the ETF ones (Gemini or Groq, Listen, Fetch new) and their prompt
  carries the fund's own saved figures. Every view ends with "Data as of" and the market-risk disclaimer. The data is copied
  from Groww into folio-market-feed-svc's database by a background sync (list daily, details weekly; the page never calls
  Groww). A line on top says when a sync is running, when no funds are saved yet, and, after Groww answers **429**, that syncs
  are paused and until when, so nobody starts one that would be refused (a 429 is never retried). The first sync starts by
  itself when the catalog is empty, or from **Admin → Mutual fund sync (Groww)**; it takes about an hour.
- **Crypto** (`/crypto`, **Crypto** in the top bar) is US only and laid out like the ETFs page: on the left a filter (coin symbol or
  name, group name), the user's **favorite groups** (each opens to show all its coins), then the **coin groups** (Layer 1 blockchains, DeFi, Stablecoins, Meme
  coins…), each a menu that opens its coins. Every group and coin has a **drag handle** (or the up and down arrow keys, Home and
  End) and a **star** (a starred coin stays under its own group with a filled star); order and favorites are the user's own and are saved at once (put back, with the reason, if saving fails).
  **Add group** and **Add coin** (a ticker, an optional name, and the groups to put it in) are the only ways to add; there is no
  import or export. Clicking a group or a coin shows its **AI analysis** on the right, built like the ETF type analysis: saved
  Gemini and Groq analyses show at once, **Fetch new** or the other provider writes one (it uses free quota), a spinner and bar show
  while the request is sent and while the provider writes, and **Listen** reads it aloud. The starting list (12 groups, 74 coins for
  user 1) was written into the database by migration V22; it is not read from a market API. Prices are not shown.
- **ETFs** (`/etfs`, **ETFs** in the top bar) is laid out like the Sectors page: **US** or **India**, and on the left a filter
  that finds ETFs by symbol or name (and types by name), then the user's **favorite ETF types** (each opens to show all its ETFs), then the **ETF types** (S&P 500, Nasdaq 100,
  Gold… in the US; Nifty 50, Sensex, Gold… in India). Each type is a menu: click it to open its ETFs; a filter opens every type
  it found something in. Clicking a type also opens its **AI analysis** on the right (like the IPO analysis): saved Gemini and
  Groq analyses show at once, **Fetch new** or the other provider writes one (it uses free quota), and **Listen** reads it aloud. It
  is saved in the market feed service's table `etf_type_analyses` by market, type name and provider; the prompt is
  `research/prompts/etf-type-analysis-prompt.txt` there. Groq writes the main sections, Gemini also the rest (life cycle, performance,
  costs, tax…). A picked ETF shows on the right with the types it is in and its own AI analysis. On the same line, left of the
  **Gemini** and **Groq** buttons, are its research links, the same icons as on the watchlists (US: Yahoo Finance, TradingView,
  Finviz, Google Finance, image search; India: TradingView, Screener, ETF Screen, Zerodha, image search). Google Finance
  needs the listing exchange, which is looked up in the US symbol directory.
  An ETF can sit in several types. The only add button is **Add ETF type** (a name and an optional description); ETFs are
  put in types by **Import CSV**. Every type and ETF has a **drag handle** (or the up and down arrow keys, Home and End): types
  move among types and an ETF within its type; the order is saved at once and put back, with the reason, if saving fails
  (not while a filter is typed). The **star** marks a favorite per user, on an ETF and on an ETF type: favorite types are listed
  first under **Favorite ETF types** (each can be opened and closed there, apart from the main list, and keeps its filled star in the list); a starred ETF is not moved, it stays under its own type with a filled star, saved per user in `etf_category_favorites` (V21). Nothing can be removed from the page yet.
  **Import CSV** (the import icon; **Export CSV** is the export icon, here and on the watchlists page, with the name as tooltip and screen-reader label) reads the layout of the owner's files `USA ETFs by Type.csv` and `India ETFs by Type.csv`: the first row holds
  the ETF type names and each column below lists that type's symbols, in the order they should show. It only adds (new types,
  new ETFs, ETFs in types), so it can be run again or with another file; names are matched ignoring case, and a symbol that
  is not valid is skipped and counted. A file with the columns `kind,group,symbol` (and optional `description,name,notes`)
  is read too. **Export CSV** writes the market's types in the same column layout, so an exported file can be edited and
  imported again. Everything is saved by folio-portfolio-api under `/api/v1/etf-catalog/{us|india}` in its own tables
  `etf_categories`, `etf_funds`, `etf_category_members` and `etf_favorites` (V20; not the watchlist or research tables).
  Types, ETFs and their order are shared by all users, favorites are per user.
- **＋ Add stocks** (next to the dropdown) opens a dialog to pick stocks. Typing searches tickers and names:
  NSE on the India page (`GET /api/india/nse/symbols`), the US symbol directory on the US page
  (`GET /api/us/nasdaq/symbols`), both on 8082. Picking a match puts it under *Stocks to add*; **Save**
  writes them to the selected watchlist for user 1, all or none
  (`POST /api/v1/watchlists/{us|india}/{id}/items?userId=1` → `watchlist_items_usa` / `watchlist_items_india`).
- The trash icon next to a ticker's star removes that stock from the selected watchlist in the database
  after a confirm (`DELETE /api/v1/watchlists/{us|india}/{id}/items/{symbol}?userId=1`). It is hidden on
  the Favorites view.
- **Import CSV** adds to the current market: a column named like one of your existing watchlists adds its new symbols there (symbols already in it are skipped), and other columns create new watchlists. Nothing is deleted. **Export CSV** downloads all of the user's watchlists for the current market, whichever list is selected, in the same format (every watchlist name in row 1, each list's ticker symbols in its column from row 2; cells that would start a spreadsheet formula, such as `=HYPERLINK(...)`, are written as plain text) from `GET /api/v1/watchlists/export?market=…&userId=1` (8081), so the file can be imported again.

## Running locally

The dashboard and watchlist pages need all three services (the Sectors page needs the UI and port 8082, and 8081 for favorites and your sector order):

| Service | Repo | Port | Start |
|---|---|---|---|
| Angular UI | this repo | 4200 | `npm install` then `npm start` |
| Portfolio and watchlists API | `../folio-portfolio-api` | 8081 | IntelliJ or `mvn spring-boot:run` |
| Market data (Finnhub, FMP, Tapetide, Upstox) | `../folio-market-feed-svc` | 8082 | IntelliJ or `mvn spring-boot:run` |

Both backends use the shared PostgreSQL database `folio_pro`. Start the database first (next section), then the
backends, then the UI. Open http://localhost:4200.

### Start the database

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

## Running in Docker or Kubernetes

The same three services can run as containers instead of `npm start` and `mvn spring-boot:run`. The UI image
(`Dockerfile`) is the production Angular build (`--configuration production,container`, which swaps in
`src/environments/environment.container.ts`) served by nginx. nginx takes over from `proxy.conf.json`
(`docker/nginx.conf.template`), so the browser talks to one origin:

| Path | Goes to |
|---|---|
| `/api/v1/*`, `/swagger-ui.html`, `/swagger-ui/*`, `/v3/api-docs*` | folio-portfolio-api |
| every other `/api/*` (`/api/fmp`, `/api/india`, `/api/us`, `/api/digest`, …) | folio-market-feed-svc |
| everything else | the Angular app (`index.html` for app routes) |

Both setups expect the backends in sibling folders (`../folio-portfolio-api`, `../folio-market-feed-svc`) and keep
PostgreSQL on the Mac (`folio_pro` on `localhost:5432`, reached from containers as `host.docker.internal`). No
local Java, Maven or Node is needed: every image builds its own sources. Only Docker Desktop is required.

### Start everything with one click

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
2. Clone `folio-portfolio-api` and `folio-market-feed-svc` next to `folio-pro-ui`.
3. Create the git-ignored settings files once:
   - `../folio-portfolio-api/.env` from `.env.example` (set `POSTGRES_PASSWORD`). The Kubernetes start creates
     `../folio-portfolio-api/application-k8s.env` from it when that file is missing.
   - `../folio-market-feed-svc/.env` from `.env.example` (Docker Compose) and
     `../folio-market-feed-svc/application-secrets.yml` from `application-secrets.example.yml` (Kubernetes): database
     login and provider keys.
4. Stop any backends started with IntelliJ or `mvn spring-boot:run` before **Start All (Docker Compose)**: Compose
   publishes the same ports 8081 and 8082.

**Using the Docker Desktop app**

- After the first **Start All (Docker Compose)**, the **Containers** view lists a `folio-pro` group with
  `folio-pro-ui`, `folio-pro-api` and `news-scheduler`. Start and stop the whole group (or one service) with its
  ▶ / ■ buttons, open logs by clicking a container, and click `8080:80` to open the app. Code changes need another
  **Start All (Docker Compose)**, which rebuilds the images.
- Containers that were running when Docker Desktop quit start again when it opens. To have everything come up after a
  restart, turn on **Settings → General → Start Docker Desktop when you sign in to your computer** and the PostgreSQL
  login item (see *Start the database*).
- The Kubernetes Deployments also come back by themselves whenever Docker Desktop starts Kubernetes; after
  **Stop All (Kubernetes)** they stay at 0 until the next **Start All (Kubernetes)**. The commands below do the same
  steps by hand.

### Docker Compose (http://localhost:8080)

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
any `mvn spring-boot:run` copies first. NSE and NASDAQ symbol files are kept in the `market-feed-data` volume.

### Docker Desktop Kubernetes (http://localhost:8090)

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

## CI/CD and the dev environment

All three repositories have the same GitHub Actions pipeline (`.github/workflows/ci-cd.yml`):

| Job | Runs on | Does |
|---|---|---|
| Build (and tests) | every push, pull request and manual run (GitHub's machines) | here: `ng build` (both configurations) and the strict `tsc` check; backends: Maven compile and all tests |
| Docker image | every run | `docker build`, to prove the image still builds |
| Publish image to GHCR | pushes to `main`, manual runs | pushes the image to the GitHub Container Registry (below) |
| Deploy to dev | pushes to `main`, manual runs on `main`, once enabled | deploys to Docker Desktop Kubernetes on your Mac (namespace `dev`) |

**GHCR (GitHub Container Registry)** is GitHub's storage for Docker images, like Docker Hub. "Publish" uploads the
image built from each `main` commit, tagged with the commit SHA and `latest`, to `ghcr.io/omkarchorghe16/<repo>`
(listed under **Packages** on the repository page). Any machine or cluster can then run exactly that build, for
example `docker pull ghcr.io/omkarchorghe16/folio-pro-ui:latest`. The dev deploy below does not need it, because it
builds the same commit on the Mac.

**Merged branches are deleted automatically.** `.github/workflows/delete-merged-branches.yml` deletes a pull request's
branch when the pull request is merged (not for forks, and not while another open pull request uses the branch). To
clean up branches merged earlier, run **Actions → Delete merged branches → Run workflow**: with *dry run* ticked it only
lists them. A deleted branch can be restored with **Restore branch** on its pull request page.

### Deploy from GitHub to Docker Desktop (dev)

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

## Build

```bash
npm run build                                  # production build into dist/
npx ng build --configuration development       # faster, unoptimized
```

```bash
npm test                                       # unit tests (Vitest, no browser or backend needed)
```

Spec files sit next to the code. The pipeline runs them on every push and pull request.

## Project structure

```text
src/
  main.ts                 bootstrap: zone change detection, HttpClient, router
  environments/           apiBaseUrl (8081) and currentUserId (1); environment.container.ts for the image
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

## Known gaps

- Unit tests cover the main pages and their rules; several dialogs and dashboard parts have none.
- `watchlists.component.ts` is still ~800 lines: loading lists and market data, favorites, sorting and saving.
- There is no authentication, and ports 8090 and 3000 are open to the local network.
- No production environment yet. The dev environment is Docker Desktop Kubernetes on one Mac (deployed by the
  self-hosted runner); there is no always-on cluster, shared database or ingress host.

## Conventions

See `.github/copilot-instructions.md` (also used by Claude Code through `CLAUDE.md`).
