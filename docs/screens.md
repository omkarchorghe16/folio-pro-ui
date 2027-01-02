# Screens

| Route | Screen | Data |
|---|---|---|
| `/login` | Sign in with email and password; the admin signs in with the name `admin` (no `@`). The left side tells what Folio Pro is for (headline, intro, four points and an illustration of an AI analysis card, from `BRAND` in `core/site/site-info.ts`; the illustration is hidden on a phone). Signed-out visitors of any other screen land here. **Forgot password?** opens `/forgot-password`. | folio-accounts-api (8083) |
| `/register` | Registration: names, email, password and country are required; date of birth, work and money, risk and goals and the investment focus are optional. A hidden field catches robots and a consent line links the Terms and Privacy pages. When it works the page shows the **recovery code** once (Copy, Download, a box to tick) before Go to sign in. When the admin has closed registration the page says so. Lists come from the service; its field messages show beside the fields. | folio-accounts-api (8083) |
| `/dashboard` | Dashboard: summary cards and Portfolio allocation; every dollar and rupee amount is shown in whole units (no cents or paise), percentages have two decimals | live: folio-portfolio-api (monthly entries) |
| `/portfolio` | **Portfolio**: All portfolios tables, Stocks & ETFs by sector and by company size, rebalance, performance and risk, US and India stocks & ETFs, and mutual funds, in tabs | live: folio-portfolio-api (monthly entries, holdings, mutual fund purchases) + Finnhub, FMP and Upstox prices via folio-market-feed-svc |
| `/stocks` | **Stock screener**: market (US or India), drop-down filters (sector, industry, market cap, P/E, ROE, debt ratio, dividend yield, revenue growth, net profit margin) and a search box; the AI (Gemini, then Groq) lists the stocks that fit | live: saved and new AI lists from folio-market-feed-svc (`/api/screener`); sectors and industries from the sector catalog |
| `/stock/{us\|india}/{symbol}` | **Stock or ETF analysis** of one security, opened from the search box in the top bar, or in a new tab from any company name or ticker in an AI answer (Sectors, ETFs, IPO, stock analysis, the screener). A symbol that the symbol list names an ETF gets the ETF analysis | live: saved market values, your watchlists and the saved or new AI analysis; with nothing saved, it waits for the **Fetch AI** button |
| `/crypto` | **Crypto** (US only): the user's coins grouped by type, with AI analysis of a coin or a group | live: folio-portfolio-api (own tables `crypto_*`, V22) + saved analyses from folio-market-feed-svc |
| `/mutual-funds` | **Mutual Funds** (India): every fund Groww lists by type and category, top funds and fund houses, each fund's details, and AI analysis of a category or a fund. The find box on the left filters the types and categories by name and also searches fund names and fund houses (`GET /funds?q=`, the 50 largest matches, a moment after the last key); a category that holds a found fund stays in the type list | live: folio-market-feed-svc's own tables `mf_*` (synced from Groww's internal API; `/api/mutual-funds`) + favorites and order in folio-portfolio-api (`mutual_fund_*`, V23) |
| `/compare` | **Compare**: two stocks, ETFs, mutual funds or coins side by side, their saved figures and then their AI analyses topic by topic | live: the same saved figures and analyses as each kind's own page; nothing of its own is stored |
| `/notes` | **Notes**: each person's own notes and to-do lists, typed or spoken, for admins and users, saved as they are written | folio-portfolio-api (`user_notes`, V28 and V29; `/api/v1/notes`) |
| `/etfs/us`, `/etfs/india` | **ETFs**: US and India ETFs grouped by type (a favorite type is listed once, under Favorite ETF types, and not again under ETF types), with AI analysis of a type or a single ETF (Fetch AI, with Listen) | live: folio-portfolio-api (own tables `etf_*`, V20) + saved analyses from folio-market-feed-svc (`/api/etf-types`, `/api/etfs`) |
| `/ipo` | **IPO Screen**: US and India IPOs by status, with details of the picked one | live: folio-market-feed-svc (Finnhub calendar for the US, Upstox lists for India, saved Gemini and Groq analyses) + favorites and order in folio-portfolio-api |
| `/watchlists/us` | **US watchlist** (`/watchlists` redirects here) | live: folio-portfolio-api + combined Finnhub and FMP data (reserve: Twelve Data, Alpha Vantage) from folio-market-feed-svc |
| `/watchlists/india` | **India watchlist** | live: folio-portfolio-api + combined Upstox, Tapetide and NSE daily data from folio-market-feed-svc |
| `/sectors/us`, `/sectors/india` | **Sectors**: US and India sector lists with AI analysis | live: folio-market-feed-svc (saved Gemini and Groq analyses) + favorites and sector order in folio-portfolio-api |
| `/forgot-password` | Choose a new password without email: the email of the account, the recovery code saved at registration (case, spaces and hyphens do not matter) and a new password. The code works once; the page then shows a new code (Copy, Download, a box to tick) before Go to sign in. A wrong email or code gives the same message. No recovery code? Ask the administrator for a temporary password. | folio-accounts-api (8083) |
| `/reset-password?token=…` | Only for an older emailed link (the app sends none now): choose a new password (8 to 72 characters, a letter and a digit). Every sign-in of the account ends. | folio-accounts-api (8083) |
| `/set-password` | After an admin gave a temporary password this is the only page that opens: enter the temporary password and choose your own. Sign out is the other choice. | folio-accounts-api (8083) |
| `/confirm-email?token=…` | Opened from the link sent to a new email address: confirms the change at once and shows the address the account now uses. | folio-accounts-api (8083) |
| `/profile` | Profile: the account's details (read from folio-accounts-api), an Edit form with the registration rules, a **Recovery code** section (password asked; makes a new code and the old one stops working; an account without a code is asked to make one, and sign in sends it here), an **Email** section (new address and password; the address changes at once and no email is sent), password change. The list of sign-ins and the activity log are not shown on this page (the Admin page still has everyone's activity). | folio-accounts-api (8083) |
| `/settings` | Settings: page to open after sign in, market to show first on Sectors, IPO and ETFs, date format (19 Dec 2026, Dec 19, 2026, 2026-12-19), number format (automatic by currency, always 1,234,567 or always 12,34,567) for an admin while it is switched on; Claude is Gemini then Groq if it gives nothing), theme (dark by default, or light; also the sun and moon button in the top bar), compact tables, hide money amounts on Dashboard and Portfolio by default; **Download my data** (a JSON file built in the browser); links to Profile and the About pages | real: folio-accounts-api (8083), saved per account |
| `/about` | About: product text, company contact, app store links and their QR codes (drawn in the browser) | text static (`core/site/site-info.ts`); contact and links from folio-accounts-api (8083, edited by the admin on `/admin/site`) |
| `/disclaimer`, `/privacy`, `/terms` | Disclaimer, Privacy policy, Terms of use (open without signing in; linked from the footer, sign in and register) | static (`core/site/site-info.ts`) |
| `/admin` | Edit the AI prompts; run scheduled jobs and other backend calls on demand; links to System status (`/admin/status`: each app up or down with its answer time, calls per second, server errors, 95th percentile, memory, database connections and uptime from Prometheus, and the accounts database in numbers; refreshes every 30 seconds), People and recovery, Admin accounts (with a Switch off / Switch on button per admin), Sign-in activity, Logs and monitoring (`/admin/logs`) Page and website access (`/admin/access`) and Website details (`/admin/site`: company contact and store links for the About page, and the **Allow new registrations** switch) | real (8081, 8082, 8083) |

## Opening a page from the menus

Every entry of the top bar and the right rail opens from any page. The files of the other pages are fetched in the background shortly after the first
page (signed in only, admin pages only for admins), so a click rarely waits. A slow page shows a thin progress line at the top. After a deploy an open tab
asks for files that no longer exist: the app then loads the picked page anew by itself, once, and otherwise shows **The page could not be opened** with
**Try again**. The page switches and settings are waited for only at the first load, at most 4 seconds.

## Stock search and stock analysis

The search box in the top bar matches a ticker or company name against the US (Nasdaq Trader) and NSE stock lists, ETFs
left out. Pick with the mouse, or the arrow keys and Enter. The page shows the price, today's and the 52-week range, the
figures saved for the stock, the watchlists that hold it, research links and the AI analysis. The analysis is the one of
the watchlists' **AI** button (table `stock_ai_analyses`): a saved one is shown without calling any AI; only when none is
saved, nothing is asked: the person presses **Fetch AI** (an ETF's analysis works the same way). Its prompt is the **Stock** prompt on the Admin page. A ticker that no list,
watchlist or provider knows is not analysed.

## Adding a stock from an AI analysis

Every stock or ETF ticker in an AI analysis (sectors and industries, ETF types and ETFs, the stock page and its heading,
the watchlist popups, IPO peers) has a small **+**. It opens a popup with a **Find a watchlist** box (type to filter the lists) and a checkbox per watchlist of that market,
so one stock can be saved to several lists at once; lists that already hold it show ticked and locked. It saves with the same call as the watchlist page. It warns when the ticker is not in the US or NSE
symbol list, since the AI can write a wrong one. Crypto coins have no **+**: watchlists hold stocks and ETFs only.

## Admin page

Opened from **Admin** in the right-hand rail (shown to the admin only; **Logs** sits right below it and opens the Logs page; the top menu has no Admin link). **AI prompts** at the top has one card per analysis prompt, grouped as Stocks (stock, sector, IPO, stock screener), ETFs (ETF, ETF type), Mutual funds
(category, fund) and Crypto. Each card's **Edit** button opens a popup with the prompt in use, to copy (the icon above the text copies all of it, unsaved edits included), edit, save (the popup closes once
the save is done)
or delete (`/api/prompts` in folio-market-feed-svc). A save goes to the database (`ai_prompts.prompts`) and, when the
service runs from its sources, to `src/main/resources/research/prompts/*-prompt.txt`; the database wins. In Docker and
Kubernetes only the database is written. Delete removes the saved prompt and puts the file's earlier text back. A change
applies to new analyses; saved ones change with **Fetch AI**. Only the admin can open this page (`adminGuard`; the Admin and Logs links are hidden for everyone else), but the
prompt and job endpoints themselves are not protected until the services check tokens (phase 3 of folio-accounts-api
`docs/plan.md`). **Accounts** at the top has three links to their own pages (admin only, with a link back): **People and recovery** (`/admin/users`) lists everyone who registered (newest first) a page at a time (10, 20 or 50 per page, Previous and Next); the search box asks the service, so it finds a person by name or email on every page. Each row has a **Status** (Active, Locked after too many wrong passwords or recovery codes, Switched off or Deleted), a **Needs attention** column (no recovery code, temporary password waiting), and gives each person two buttons: **Unlock** (opens a locked sign in at once) and **Temporary password** (asks first, then shows a 12-character password once, with Copy, to hand over; the person is signed out everywhere and must choose their own at the next sign in); an admin's own password is set on Admin accounts. **Admin accounts** (`/admin/admins`) lists the admins, adds one in a popup, **edits** one (an Edit button next to Send again opens the same popup with the username, first name, last name and email; `PUT /api/v1/admin/admins/{id}`) and sets a password (folio-accounts-api). **Add an admin** asks for username, first name, last name and email (all four required, marked with a star), with no password: the new admin gets an email with their username and a link, valid 24 hours, to choose their own password (**Send again** in the list sends a new link). Until SMTP is set up on the accounts service the email is only in its log, and **Sign-in activity** (`/admin/activity`) shows everyone's sign-ins, failures, sign-outs and password changes (filter by account id) and the active sign-ins, each of which the admin can end. **Architecture** has one button, **Architecture diagram**, which opens `/architecture/index.html` (diagrams and tables kept in step with every feature). **API endpoints this web app does not call** lists, for each of the three backends, the endpoints no screen uses (from `core/admin/api-coverage.ts`), for the owner to decide on. The **API documentation** section has a Swagger card for each of the three services. **Monitoring and access** has two more links: **Design** (`/admin/design`, admin only, with a link back) shows every colour, type, spacing and corner token and every shared component as they look in the current theme, and **Feature comparison** (`/admin/features`, admin only, with a link back) lists every web feature next to what the iOS app has (Working, Partly, Not yet, iOS only, Not planned, with a note) from `core/admin/feature-parity.ts`, with a filter for what iOS lacks, so the owner can decide what to build in iOS next. Change a row in the same commit that ships a feature on either side.

**Metrics** (`/admin/metrics`, admin only, with a link back) lists the service level objectives (availability 99.5%, latency, provider success; see `docs/slos.md`), what each indicator means and links, per indicator and per time range, into the Grafana dashboard **Folio Pro SLOs and SLIs**; the indicators that are not measured yet are marked.

**AI providers** (`/admin/ai-providers`, admin only, with a link back) has an on and off switch for **Gemini**, **Groq** and **Claude** (Paid badge). Gemini and Groq are on until switched off; Claude is off until switched on. A provider that is off has no button on any analysis page or in Settings, no new analysis asks it, and its saved analyses are kept but not shown. The page names any provider without an API key. While Claude is on it also offers the model, Sonnet 5.5 (default) or Haiku 5.5. **Analyse** and **Fetch AI** ask Gemini, then Groq, and never Claude: Claude is asked only when an admin picks its button. Reads and saves `GET`/`PUT /api/ai/providers/switches` and `/api/ai/providers/claude` (`AiProvidersService`); every signed-in page asks `GET /api/ai/providers` for the providers to offer. Under each switch the page shows the daily usage (`GET /api/ai/providers/usage`, which never calls a provider): this app's own limit over the last 24 hours, and per model the requests of today against the provider's limit. Groq reports its limit and what is left with every answer; Google names Gemini's only when it refuses a request over it, so until then the page says that it is not known. While a provider refuses requests for a used-up daily limit, the model has a "Daily limit exceeded" badge, and so has the AI providers card on the Admin page. "Today" is the Pacific day. **Files for the import of holdings** on the same page switches CSV, Excel, PDF, screenshot and photo on or off (all on at first).

**Alerts** (`/admin/alerts`, admin only, and the bell in the top bar of an admin) lists what went wrong in the last 7 days, the ones going on first, with what to do, and when the last database backup was made. The bell shows how many are new, opens the latest five and then counts them as seen, on every device of that admin. The app asks when a page opens and every minute in a visible tab. When Prometheus does not answer the page says so instead of "No alerts". The rules are in [monitoring.md](monitoring.md).

**Scheduled jobs** (`/admin/jobs`, admin only, with a link back) says what each job does and has an on and off switch, its times, its last run by the schedule and its last run by hand. Every job is off until switched on; the Run now buttons work either way.

**iPhone app** (`/admin/install`, admin only, with a link back) shows a QR code of `foliopro://open`: the iPhone's Camera opens the installed Folio Pro app with it, not the browser. An iPhone without the app has nothing to open, so the page also says how to install it from the Mac (`Install on iPhone.command` in folio-pro-ios, every 7 days with a free Apple ID).

**Architecture** (`/admin/architecture`, admin only, with a link back) shows the architecture diagram page inside the app (so Back works; it follows the light or dark theme), then the **pending work** of the web app and the iOS app (the same lists as `docs/long-term-todo.md` and the iOS `docs/roadmap.md`) and the endpoints of the three backends this web app does not call.

**Endpoints** (`/admin/endpoints`, admin only, with a link back) lists every endpoint of folio-accounts-api, folio-portfolio-api and folio-market-feed-svc (one table per backend and area): the method and path, what it does (the backend's own summary and description), the parameters, body and answer codes, whether the web app calls it (and from which service file) and whether the iOS app calls it (and from which file), and a **Your decision** box (Undecided, Keep or Delete) kept in this browser. Filters: backend, a search box and **Called by** (All, Neither, Web only, iOS only, Web and iOS). The summary line counts the endpoints each way. Nothing is deleted by the page: it is a list to decide from. The same table is written in `docs/endpoint-usage.md`.

**Logs and monitoring** (`/admin/logs`, below) and **Page and website access** (`/admin/access`). The latter is a table of the menu pages (Dashboard, Portfolio, Sectors, Stock screener, IPO, ETFs, Crypto, Mutual Funds, Notes, US and India Watchlist) by role (Admins, Users) as one compact row per page: for each role, **Open**, **US** and **India** boxes on the same line (a dash where a page has no such part; Crypto, Notes and the two watchlist pages have no markets, Mutual Funds is India only). Ticking only changes the table on screen (changed boxes are highlighted, with an "n unsaved changes" count); **Submit** sends the boxes that changed in one call (`PUT /api/v1/admin/features?platform=`) and only those flags are updated in folio-accounts-api (`role_feature_access`, including `us_enabled` and `india_enabled`), all or none; **Discard** goes back to what is saved. A market that is off is hidden on that page for the role: no button for it, the page opens on the other market, and on the Dashboard and Portfolio its country panel is left out; a page with every market off is closed like an off page. An off page leaves the top menu and the side menu of everyone of that role, and a direct link goes to the dashboard; the list is refreshed at most every 30 seconds, on navigation. Profile, Admin, Logs and Page access cannot be switched off. It hides pages; the data is protected by the token check of folio-portfolio-api. **Web, iOS and Android** buttons above the table choose the app: each has its own boxes, unsaved ticks stay when another app is shown (the button counts them), and Submit saves the app on screen. The phone apps have boxes for users only (`mobile_feature_access`), because an admin sees every page there. The iOS app does not read its page boxes yet and follows the Web ones; there is no Android app yet, so its pages start off.

**Website links** are below the page switches on **Page and website access** (`AdminAccessLinksComponent`; the old address `/admin/links` leads there): an On / Off toggle for admins and for users for each link to another website, in six groups: US stocks, India stocks, US ETFs, India ETFs, Mutual funds and IPO (the Google search for US and for India IPOs; filings and prospectuses have no switch, and Sectors has no such links). They belong to the app picked above, have both roles in the phone apps too, and are saved with the same **Submit** (keys `link-<group>-<website>`, in the same list as the pages). All are on at first. They apply on every page with the link: the watchlists, the stock and ETF pages, the mutual fund page, the IPO page, Compare and minimized analyses. The iOS app follows its own website switches from its next version; its pages still follow the Web ones.

**Metrics** (`/admin/metrics`, admin only) shows the Grafana dashboard **Folio Pro AI analysis** (`k8s/logging/folio-ai-dashboard.json`) panel by panel in the page (an iframe each, a range choice of 1 hour to 30 days, light or dark to match the app; the panel ids are in `core/admin/ai-panels.ts`): how long a Gemini or Groq request takes (median and 95th percentile, by provider and kind of analysis), outcomes and fallbacks, whole-analysis time, the wait for a free slot and the same requests from the logs. Above the panels are **native cards** (median and 95th percentile request time, requests, the share that gave an answer, second-provider fallbacks, Gemini backup model) and two tables (by provider with rate limits and the wait for a free slot, and by kind of analysis), read from `GET /api/v1/admin/system/ai?range=` of folio-accounts-api, which asks Prometheus (`1h`, `6h`, `24h`, `7d`, `30d`; the same range as the panels). Below them are the SLO table and its links. Grafana asks for its own sign in once per browser. Logs and metrics are kept 30 days.

**Logs and monitoring** (`/admin/logs`, its own page with a link back) opens the [dev logs](logs.md) (Grafana) in a new tab:
for all apps the whole dashboard, **Errors only**, **Warnings only**, **Normal logs (all lines)**, errors of the last 24
hours and the last 7 days; the same links for each app (`folio-pro-ui`, `folio-pro-api`, `folio-market-feed-svc`); a
**Search logs** box for a request ID (`X-Request-ID`) or any text; and the terminal commands (`folio-pro.sh logs …`,
also for Docker Compose, whose logs Grafana does not collect). The links are built in `src/app/core/admin/log-links.ts`
from `environment.logsBaseUrl` (`http://localhost:3000`) and the dashboard's `app` and `search` variables and panel ids
(`k8s/logging/folio-logs-dashboard.json`); keep them in step. **API documentation** below links each service's Swagger UI
with two buttons each: **Dev Swagger** (the dev stack, port 8090) and **Local Swagger** (the service on its own port 8081, 8082 or 8083, each `/swagger-ui.html`), plus OpenAPI JSON (`/v3/api-docs`) links. On the dev stack only
the page's port is published, so the market feed and accounts Swagger are static pages on it (`/api-docs/market-feed.html`,
`/api-docs/accounts.html`, in `public/api-docs/`) that read the OpenAPI document through nginx. Either way "Try it out" reaches
the right service. **Authorize** takes an access token (`accessToken` in the answer of `POST /api/v1/auth/login`) and sends it with every call. The links are in `API_DOCS` (`src/app/core/admin/api-docs.ts`) and
use `environment.apiBaseUrl` and `environment.devDocsBaseUrl`.

Below that, each card runs one backend call and shows the HTTP status, time
and response body. Scheduled jobs (all in folio-market-feed-svc; they run by themselves only while switched on under **Scheduled jobs**): daily news
digest (`POST /api/digest/run`, asks for confirmation), NSE symbol sync (`POST /api/india/nse/sync`), US symbol
sync (`POST /api/us/nasdaq/sync`), mutual fund sync from Groww (`POST /api/mutual-funds/sync`, asks for
confirmation). Other actions: mutual fund sync status, health checks for both services. To add a call, add an entry
to `ADMIN_ACTIONS` in `src/app/core/admin/admin-actions.ts` with its `jobs` or `check` (and its path prefix to `proxy.conf.json` if it
is a new 8082 path).

Every card also shows its **last run**, also after a reload and on another device: for a job the later of the run by its schedule and the run by
hand (`GET /api/jobs`, table `job_switch`), for a check the time an admin last ran it (`GET /api/v1/admin/checks`; the page reports each
run with `PUT /api/v1/admin/checks/{check}`, table `accounts.admin_check_runs`). A dash means that no run is saved. Every card of the Admin page has
its own icon (`admin-icon.component`).

## Dashboard and Portfolio page

US (USD) and India (INR) are separate everywhere and never converted or added together. The dashboard shows the
summary cards and Portfolio allocation; the **Portfolio** page (`/portfolio`) has these tabs (`app-tab-bar`), with the open one in
the address (`?tab=`), so a refresh or a bookmark opens it again:

| Tab | `?tab=` | Shows |
|---|---|---|
| All portfolios | `all` | asset types and sub asset types of both countries |
| Sectors & company size | `allocation` | sector cards and company size cards, US and India |
| Rebalance | `rebalance` | Target vs actual, Concentration check, Theme exposure |
| Performance & risk | `performance` | Your holdings against the S&P 500 or Nifty 50 (3 months, 6 months, 1 year; chart and each holding), Portfolio map, Gain and loss by holding, Risk level, Growth over time |
| US holdings, India holdings | `us-holdings`, `india-holdings` | the stocks & ETFs table of the country with **Buy** and **Sell**, where the money is, and what was sold (only countries the role may see); see "US and India holdings" below |
| Goals | `goals` | What the person saves for (name, country, amount, date), the holdings that count for it, a progress bar and what is missing a month |
| Calculators | `calculators` | Monthly investment (SIP), One-time investment, and Reach an amount; nothing is saved (`portfolio/calculators/`) |

- **Import from a file** (button at the top of the page, `portfolio/import/`): choose the country and a CSV, Excel, PDF, screenshot or photo of up to
  5 MB. AI reads it and the popup shows an editable list (symbol, name, type, quantity, average cost, add and remove rows) with a remark on each row
  that needs a look; a missing average cost or a wrong or repeated symbol blocks saving. Nothing is saved before **Confirm and save**. When the country
  has holdings, a second question says how many are deleted and which are not in the new list; only **Delete and replace** replaces them. The sold table
  and the goals stay, and a symbol that was held keeps its sector. The popup says that a picture or scanned PDF goes to the AI as it is. Photos are drawn
  again in the browser, which leaves out the place a camera saves in them.
- **Calculators**: the yearly return is the person's own assumption and is compounded to exactly that much a year (monthly rate = yearly rate to the
  power 1/12), so a SIP shows a little less than sites that divide the rate by 12. Money is paid in at the start of each month. Inflation, tax and fees are
  not counted, and the page says so.

**US and India holdings** (`portfolio/holdings/`):

- **Buy** adds shares to a holding (shares and price paid; the popup shows the new average). It stays one row with the average price of all its shares.
- The day of the prices stands once, under **Price** in the table's header; a price more than a day older is named above the table.
- The symbol and the name of a stock or ETF, held or sold, open its analysis (`/stock/{market}/{symbol}`) in a new tab.
- Each holding stays on one line: the columns are as wide as their text, and a long name is cut to the width that is left (point at it to read it).
- **Patterns to learn from** (`portfolio/patterns/`, the same card as on Mutual funds): **Sold too early?**, **Winners sold, losers kept?** (10% or more below the
  cost), **Short holds** (sales with a day of purchase, within a year), **Too much in one place** (one company or sector above the limits of the Rebalance
  tab), **ETFs that hold the same** (US only, from 50%) and **Too small to matter** (below 2% each, from five holdings on). The limits are in `pattern.ts` and `stock-patterns.ts`.
- **Sell** takes shares off a holding (date, price, shares, amount or everything; the day of purchase is optional). The popup shows the profit
  and what is left. The average buy price stays, and a holding sold completely leaves the table. A holding without a quantity cannot be sold.
- **Sold stocks & ETFs**, the last section, appears after the first sale: invested, received, profit, yearly return (only with the day of purchase), **Worth now** and the same
  **Result** as Sold mutual funds. Edit and Remove change the holding too: removing a sale puts the shares back.
- **Where your money is** splits the current value by category (Stocks, ETFs, and apart from them Gold & commodities, Crypto and Bonds & cash when held, `etf-category.ts`), company size and sector, and lists the **companies
  held more than once**. US: own shares and ETFs, with **Overlap between ETFs**, from each ETF's last quarterly report to the SEC; it needs the
  contact address `SEC_CONTACT_EMAIL` in folio-market-feed-svc, else the page says it is not set. India: own shares and mutual funds; what India's ETFs hold is not known.

- **US ETFs are looked through** for company size and sector (`etf-split.ts`, `sector-parts.ts`; also on Sectors & company size and in Target vs actual):
  an ETF counts for the sizes and sectors of its companies, by their weight, with cash and derivatives spread over them. Sectors are brought back to eleven
  names (`sector-names.ts`). Companies no provider knows are **Size not known** / **Sector not known**.
- **ETFs that no public report covers** (new US funds, and all India ETFs) get their sizes and sectors from AI: first from the ETF's saved AI analysis, when that lists
  at least 60% of the fund, at no cost; else **Fetch AI** in By company size or By sector asks once for all such ETFs and fills both cards. The estimate is saved for every
  user and named as one. Without it, an India ETF counts by its type and saved sector.
- The titles of **Where your money is** (all its cards together) and of the **Sold** tables, also on Mutual funds, are buttons that close and open the
  section; the choice is kept in the browser per account (`CollapsedSections`).

Closed tabs are hidden, not removed: all tabs read the holdings tables, and choices made in a tab stay.

- **Stocks, ETFs and Mutual funds amounts** come from the holdings (quantity × average cost, and quantity × latest price), for
  `STOCK` and `ETF` holdings separately; India's Mutual funds from the units still held at the latest NAV (zero when all are sold). A holding without a quantity or price is left out, and the page says so. The
  typed amount stands in while there are no priced holdings. **Use my amount** / **Use holdings** (All portfolios, and
  the dashboard's **View** popup) picks which counts, with both shown; typing a new Stocks, ETFs or Mutual funds amount in the popup
  and saving picks the typed one. The choice is saved per user and country (`/portfolio-value-sources`). With holdings
  in use, totals and allocation are worked out in the browser (`portfolio-valuation.ts`) and typed sub asset types of
  that row are not listed.
- The **eye button** at the top of both pages hides money amounts and quantities as `••••`; percentages stay. Amounts
  are always visible when a page opens. The edit popups still show what you type.

- **Portfolio entries** (summary cards and Portfolio allocation on the dashboard, All portfolios on the Portfolio page): every **Edit** opens the same popup for
  that country. Enter *Invested* (total cost still held) and *Current value* for
  each asset type; there is no month or year to pick. Amounts are stored as the current calendar month.
  Earlier months stay saved but cannot be edited here. **＋ Add asset type** adds your own type and every type name can be edited; new and renamed types
  are kept per country. **＋ Sub asset type** adds any number of named entries (Home, Rental
  flat, …) under an asset type, which then shows their total; an asset type has either its own amounts or
  sub asset type amounts. Types are never deleted: **Hide** keeps them in saved months and leaves them out of new ones,
  and **Show hidden types** brings them back. In a new calendar month the popup is filled in from the latest saved amounts. Saving replaces
  that country's current month and stores the types in one request (`PUT /api/v1/users/{userId}/portfolio-entries/{US|India}/months/{yyyy-MM}`); totals,
  allocation and profit come from `GET …/portfolio-entries/{US|India}/summary`.
- **Coming dates** (dashboard and All portfolios): results, ex-dividend days, bonus shares, splits and board meetings of the next 120
  days, only for stocks and ETFs held now. Dates within 7 days are highlighted there and next to the symbol in the holdings tables, and
  counted on the calendar in the top bar until it is opened (kept in the browser per account). "Expected" marks a dividend worked out
  from earlier payments. There is no email or push.
- **Portfolio allocation**: **View** opens a popup with every asset type and sub asset type of that country
  (invested, current value, profit, share of the country's value) and **Edit** and a trash icon on each row.
- **Delete** (trash icon in the View and Edit popups; immediate after the app's popup is confirmed in View, with Save in Edit) removes the
  current amounts of an asset type, with its sub asset types, or of a sub asset type, and hides it. The API has no type
  delete, so earlier months keep their amounts and **Show hidden types** brings the type back.
- **All portfolios**: one table for the US and one for India. Asset type rows show the number of their sub asset types;
  sub asset type rows below them are muted, with a ↳ and an empty *Asset type* cell. An asset type with sub asset types
  is their total, so it has no **Edit** (here and in View); its sub asset types do.
- Net worth is green when it is more than invested and red when it is less; Total profit follows its
  sign. Each country has three cards (Net worth, Total invested, Total profit), with the currency beside the title and
  the profit percentage beside the profit.
- **By company size** (US and India, under the sector cards; the Invested / Current value buttons apply to both): the percent
  in large, mid and small cap of all stocks and ETFs. A stock is placed by its market value from `/api/market` with details
  (US: $10B and $2B; India: the reported AMFI cut-offs of June 2026, `SIZE_LIMITS`, to be updated with a new list). A US ETF counts
  for the companies in it; where these are not known, and in India, it is placed by its types on the ETFs page (S&P 500, Mid Cap…); gold, silver, currency and bond ETFs are **Not companies**. The
  market value providers give for an ETF is the fund's own size, so it is not used. A theme ETF, or a stock without a market
  value, is **Size not set** until the person picks a size in that row (kept in the browser, per account, `SizePicks`).
- **Rebalance** and **Performance & risk** (`portfolio/insights/`): seven cards for the country chosen with the US / India buttons, for stocks and
  ETFs at current value. **Target vs actual** (target percent per company size, and the amount to add or trim without new
  money), **Concentration check** (holdings and sectors above the limits, 10% and 25% until changed), **Portfolio map** (box size
  = value, color = gain or loss, percent written out), **Theme exposure** (from sector, ETF types and name, not from the
  contents of an ETF), **Gain and loss by holding**, **Risk level** (beta by value, US only; a beta beyond ±5 is left out as
  unreliable; 52-week position) and **Growth over time** (typed monthly amounts of all asset types). Targets and limits are
  kept in the browser per account (`PortfolioGoals`).
- **Stocks & ETFs portfolio by sector** (US and India side by side, from the rows of the holdings tables): money and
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
  price or quantity show `—` and are left out of the totals; profit % needs only the price. Their totals are the Stocks and ETFs amounts above.

## Sectors page

- **US** and **India** are separate sector lists with separate saved analyses. The starter lists come from
  folio-market-feed-svc; the **＋** button beside the filter (admins only) adds a missing one for the shown market and then keeps that market open on the next load. The name is checked first by an AI provider (folio-market-feed-svc, a very small question): a name that is not a real sector or industry, such as random letters, is refused with a message and nothing is saved or analysed; if no provider can check it, it is not saved either.
  Each sector has an arrow (▸/▾) on the left of its name that opens or folds its industries, and admins also get a delete icon: after a
  "Are you sure you want to delete?" popup, `DELETE /api/research/sectors/{id}?market=` removes the sector, its industries
  and their saved analyses for every user (a removed built-in sector stays removed after a restart). Sectors cannot be renamed.
- **Links opened in a new tab** (a company or ticker in an AI answer) stay signed in: the new tab asks the open tabs for
  the session over a same-origin `BroadcastChannel` and gets an access token, never the refresh token. With no other tab
  open (for example a pasted link in a fresh browser) it goes to the sign-in page. Signing out in one tab signs out all.
- **A page left alone does not look alive with a dead session** (`core/auth/session-watcher.ts`). The first click or key after
  a minute without one renews the token and asks folio-accounts-api whether the session stands (`GET /api/v1/accounts/me`);
  coming back to the tab does the same; every 30 seconds the page renews its own token. When the sign in is over (ended from
  another device, token not renewable) the person goes to Sign in with the message "Your session has ended. Sign in again to
  continue."; after 30 minutes without a click or key they are signed out with "You were signed out because the page was left
  idle…" (the refresh token is ended). Two minutes before that a popup asks **Do you want to continue?** with the time left: **Continue** (or Escape) keeps the
  session, **Sign out** ends it, and without an answer the person is signed out. Clicks count for all open tabs, so a tab in the background signs nobody out. While
  folio-accounts-api cannot be reached (a deploy) nobody is signed out: the renewal is tried again. Signing in again opens the page the session ended on (its address, with the tab where that is in it), for the same
  person only; an address opened without a session opens after signing in too. After Sign out the start page opens. The same holds for every page and for admins: a page that needs a sign in and has lost its
  session in any way (signed out in another tab, renewal refused) goes to Sign in at once, and no call is sent without a token, so no page shows the
  service's "Sign in to use this call". An address opened with an expired session says why too. Every call of the three services carries the token (only sign in,
  registration, the public website details and `GET /api/digest/health` are open).
- **Market is the address (Sectors and ETFs).** `/sectors/us`, `/sectors/india`, `/etfs/us` and `/etfs/india` are separate
  routes (`marketRoutes`), picked from the **Sectors** and **ETFs** drop-downs in the top bar, like Watchlists. The page has
  no US/India switch of its own; the heading says which market it shows. A market switched off for the role is left out of
  the menu and its address goes to the other market (or the dashboard). The bare `/sectors` and `/etfs` open the side last
  used, else the Settings default.
- **Market memory.** IPO, Stock screener and, as the bare address's default, Sectors, ETFs and the watchlists remember the US or India you last used on
  each page for the browser session (`shared/state/market-memory.ts`, `sessionStorage`, cleared at sign out), so a reload
  or a return to the page opens that market. The Settings default market only applies the first time in a session.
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
  work like sector reports (saved first, AI only when nothing is saved or on **Fetch AI**, separate per market, listen,
  PDF and age) but are shorter: no outlook sections. **＋ Add industry** adds a missing one; none can be changed or
  removed.
- Picking a sector or an industry shows its saved analysis and never calls an AI service by itself. With none saved, it says
  so and waits for **Fetch AI**, as on every AI analysis.
- **Minimize** (the dash button) is on every AI analysis: beside × in the watchlist popups, and among the header buttons
  of the sector, industry, ETF, ETF type, IPO, crypto and mutual fund analyses (also on the stock page). The analysis becomes
  a tab at the bottom left of every page that says **Writing…**, then **Ready** (or **Needs a look**, **Not written**). Click
  it to read the analysis in a popup without leaving the page; × on the tab removes it. The AI keeps writing whether or not
  anything is open, because folio-market-feed-svc does the work in the background. The tabs are kept in memory only: a
  reload or a sign out clears them, and the saved analysis is still on its page. It is disabled for the moment between
  pressing Fetch AI and the service accepting the request.
- **Fetch AI** is the one button on every AI analysis (sector, industry, stock, ETF, ETF type, IPO, crypto, mutual fund;
  US and India). It stays visible but cannot be pressed when the saved analysis was written today (the person's own calendar day), with a line that
  says so; an admin always can. **Search with AI** of the stock screener does the same for a list of the same filters. The backend asks Gemini, then Groq if Gemini is over its limit or fails, using only the services switched
  on under Admin > AI providers. There is one saved analysis per subject: the new one replaces it, whichever service wrote
  it, and **Last updated … by** names that service. When no service can write one, a message says so, gives the reasons
  and keeps the saved one.
- An analysis has an overview, key figures, market size, segment shares and industry growth charts, industries, a value
  chain diagram, companies, growth drivers, risks, SWOT and developments. The service saves it as JSON and the app
  draws it; sections without data are left out.
- Beside the name of the shown report, the age of its saved analysis is shown (such as *2 weeks old*): green under 7
  days, amber under 30, red from 30 days with *Fetch AI recommended*, with the date it was last updated. The left list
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
  a tint on the sentence and a marked, underlined word; the page, a scrolling card or table and the popup follow each word; voices that do not report words, such
  as some online Chrome voices, show the sentence only), with **Pause**, **Resume**, **Stop**, a speed of 1×, 1.25× or 1.5× (kept in the browser) and the share read so far.
  It reads the text and tables (the column names with a table's first row only); charts and the value chain diagram are skipped. The browser's own voice is used (Indian
  English for India when the device has it), so it costs nothing; depending on the chosen voice, the browser may send the
  text to its vendor. Switching sector, provider or page stops it.
- A Gemini analysis also has competition sections (country shares, Five Forces, competitor positions, typical
  profitability, costs), outlook sections (life cycle, demand drivers, regulation, opportunities, risk map, cycle
  position and a sector dashboard) and **All stocks by size**: up to 10 large, mid and small cap stocks each, with their
  weight in the sector, market cap, P/E, ROE, revenue growth and dividend yield. A single ETF's Gemini analysis has the
  same table with weights in the ETF, and an ETF type's with weights in a typical ETF of the type. These figures are AI estimates, not live data, and the lists are not complete.
  Writing a sector analysis takes four requests and can take several minutes. Groq writes the main sections only, and
  older saved analyses lack the extra ones until **Fetch AI**.
- Buttons look the same on every page (`src/styles/_buttons.scss`): solid blue for the main action, solid grey for the
  rest.
- The Sectors and watchlist pages show the favorites as buttons above the page's content (ETFs has them in its menu and default view). A button opens its
  item and marks it in the list on the left, and picking it there marks the button. Drag a button (or use the arrow
  keys, Home and End) to change the order, which is saved in the database. It is the same order as the list's. On
  the pages with a menu, picking something after scrolling down brings its title back into view.
- Every AI analysis, on its page and in the popups, has one layout (`src/styles/_analysis-layout.scss`): one column of topics in reading order that use the
  whole width, drawn before it is written (`shared/components/analysis-visuals`): dials for the verdict, tiles for figures, bars for holdings, returns (from a
  zero line) and P/E against peers, a donut for shares, a scorecard for fundamentals, tailwinds beside headwinds, and risks from high to low with a
  meter. Each text starts with its main sentence, larger. A table of the AI's own sections is drawn too: numbered steps as a chain, one measure or returns by
  period as bars, and the table stays only when it says more than the drawing. Nothing is added to the answer; an unusual text is shown as it is. A wide table scrolls sideways.
- The analysis header with the **name** of what is analysed (two lines at most on a phone), **Listen**, **Pause**, **Compare with…** and **Fetch AI** stays below the top bar while the analysis scrolls (on Sectors with the menu of
  its sections), and the list on the left stays too. Picking something else there brings the top of the new one into view.
- It needs API keys in folio-market-feed-svc (see its `docs/sector-research.md`). The free tiers have no live web
  search, so every figure is an AI estimate from training data and can be outdated or wrong.

## Watchlist pages

- Opens with a watchlist already selected (US: `TOP`; India: the first in the list) and loads its stocks.
- The star in a table row marks a favorite **stock** for every list of that market
  (`PUT /api/v1/watchlists/{us|india}/favorite-symbols/{symbol}`); the **Favorites** view collects them. Starred
  rows (stocks, then ETFs) are always at the top of every list that holds them, whatever column sorts the table; the star is
  saved per user (`watchlist_items_usa`/`_india`.`is_favorite`). Favorites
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
  reused for 21 days); Twelve Data and Alpha Vantage fill what both lack. Saved values show at once; the service refreshes stale ones in the background, the list you are
  viewing first, and the page asks every 5 seconds until it is done (up to about 15 minutes). The optional **Price
  source** and **Price last updated** columns ("Last updated" group) show where each price comes from.
- India data (watchlist and dashboard): one endpoint, `POST /api/market/india`, returns each stock already merged by
  folio-market-feed-svc from Upstox (live quotes, key ratios) and Tapetide (profiles). Saved values show at once; the
  service refreshes quotes older than 50 seconds, and Tapetide profiles and Upstox ratios older than a day, and the page
  asks every 5 seconds until it is done. Price and the day's values come from whichever of the two is newer; P/E, P/B,
  ROE, ROA and ROCE from Upstox when saved after the Tapetide profile; growth, analyst ratings and so on
  from Tapetide's last saved profile. Market cap, P/E and the 52-week range come from NSE's daily files when those have
  none or theirs is over a week older, and so does the price while Upstox is down. ETFs have no company ratios or market cap;
  companies only on BSE are not in NSE's files.
- While folio-market-feed-svc has paused Tapetide (quota used up, plan expired or token rejected;
  `GET /api/india/tapetide/status`), a short generic notice above the table says that company details show their last saved
  values and when they refresh (the provider's own message is not shown). The optional **Price source**, **Price last updated** and **Last updated** (India fundamentals) columns ("Last updated" group in **Edit columns**) show when each row's numbers were saved. In **Edit columns**, drag a selected column by its ⠿ handle, or focus the handle and use the arrow keys, Home and End, to change the column order.
- India page: ETF rows have a soft violet tint and an **ETF** tag, and are listed after the stocks (starred ones stay at the top)
  (the column sort applies within each group). ETFs are recognised from NSE's ETF list
  (`GET /api/india/nse/symbols`, loaded once; it also says which companies are only on BSE, for the TradingView link), a Tapetide stock type of ETF, or an ETF-style ticker.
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
  `https://zerodha.com/markets/etf/NSE/{symbol}`). To change a site or its icon, edit `shared/utils/research-links.ts` and the file; the ETFs page shows the same list. An admin shows or hides each icon on **Admin > Page and website access**.
- On an ETF row the **AI** icon opens the same analysis as the ETFs page (saved in `etf_fund_analyses` with
  `research/prompts/etf-analysis-prompt.txt`, or the prompt saved on the Admin page). A saved analysis is shown at once;
  when there is none, Gemini (Groq if it fails) is asked straight away.
- On a stock row the **AI** icon (US and India) opens a popup with an AI analysis of the company (`StockAnalysisComponent`,
  `/api/stocks/{us|india}/analysis` on folio-market-feed-svc). The ticker, company name, country (from the market), sector
  and industry go to the editable prompt `research/prompts/stock-analysis-prompt.txt`. A saved analysis is read from table
  `stock_ai_analyses` (one row per market, ticker and provider) and shown with its **Last updated** date without calling
  any AI; when nothing is saved nothing is asked until the person presses **Fetch AI**, and the answer is saved for next time.
  **Fetch AI** again replaces it. In the watchlist popup the analysis header (Listen, speed, Fetch AI) stays on top while the
  analysis scrolls.
  The analysis has a **Fundamentals: the numbers** section (`FundamentalsCardComponent`: groups such as Growth, Profitability, Balance sheet, Cash flow and Valuation, each with a Strong, Average or Weak chip and its figures against peers) and a **Peers** list of companies in the same narrow niche, small and mid-sized first (a Large, Mid or Small badge, the market cap, the P/E and the niche on each). The names of the watchlists that hold the stock go to the AI as a hint of that niche. The open sections include the inputs or prerequisites of the business, large investor deals, and the stocks that gain if the company or its theme fails. An analysis saved before these were added shows neither section until **Fetch AI**. The ETF analysis (ETFs page and the popup on an ETF row) has the same two: **Fundamentals of the holdings** and **Similar ETFs** with a size badge and the fund's assets.
- **52-week range** (Technical group in **Edit columns**, US and India, stocks and ETFs) is one line instead of two
  numbers: a red dot at the left end is the 52-week low, a green dot at the right end the high, and the white dot is today's
  price, written above it; the low and high figures are written under the ends in red and green. Hover for the sentence; screen readers read it. It sorts by where the price sits in the range, and shows — when the low, the high or
  the price is missing. There are no separate 52-week high and low
  columns: the services still send both values, and a saved choice of either shows this column in its place (`column-keys.ts`).
- **Default view of ETFs, Crypto, IPO, Sectors and Mutual Funds**: each page always opens on cards instead of the last item, and **Home**, the first button of
  the menu on the left, brings them back. Every row opens its item. **ETFs**: favorite ETFs with price and day change, favorite types, the five
  **top risers** and **top fallers**. **Crypto**: favorite coins and groups, and all groups with their number of coins (no prices yet). **IPO**: favorites, **open now**
  with the first to close on top (India), **coming next**, the **biggest** by offer size, and **recently priced** (US) or **recently listed** (India). **Sectors**:
  favorites, and the sectors **not analysed yet**. All four end with or contain **Latest AI analyses** (six, with attractiveness, risk and the
  summary). Prices are the last saved ones with their day, never fetched for this view; risers and fallers compare one trading day only, the day most saved prices are
  of. Nothing here calls an AI provider.
- **An item without a saved analysis** shows a **No analysis yet** card, and below it the ETFs of the type, the coins of the group or the industries of the sector.
  The card names the item. An **ETF** also shows its last saved price with its day, and the other ETFs of its type with theirs (`etf-quick-look.component.ts`).
  The ETFs page builds a new panel for each pick, so that a translated page (Chrome's Translate) does not keep the name of the one before.
  A click in the menu brings the top of the item into view at once (`shared/utils/show-top.ts`), however late its analysis arrives.
- **IPO Screen** (`/ipo`) is laid out like the Sectors page: **US** or **India**, the IPOs of the picked status on the left
  (US: Expected, Priced, Filed, Withdrawn from Finnhub's calendar; India: Upcoming, Open now, Closed, Listed from Upstox,
  filterable to Mainboard or SME), the picked IPO on the right. It opens on the first status that has IPOs, and a filter
  box narrows a status by name, symbol or industry. The detail shows a plain-words timing line ("Bidding opens in 2 days"),
  price range, issue size, subscription, lot size and the least you must invest (India), the listing price and gain, the
  latest price of a listed IPO, the bidding and allotment timeline, the registrar, the company profile and latest quote
  (US), and links to the prospectus (RHP and DRHP for India, SEC filings for the US). The calls are
  `GET /api/ipo/us`, `/api/ipo/us/{symbol}`, `/api/ipo/india?status=` and `/api/ipo/india/{id}`; a status that
  fails to load is named and the others still show. Below the details, **AI analysis** shows the saved
  analysis of the IPO (summary, how it earns, key numbers, use of proceeds, strengths, risks with levels, listed peers and
  valuation, red flags, a checklist for the prospectus, and a risk level). It never calls an AI provider by itself: press
  **Fetch AI** to write one, which uses their free quota and takes a minute or two. The wording of the
  question is the owner's file `research/prompts/ipo-analysis-prompt.txt` in `../folio-market-feed-svc`. **Listen** reads the
  saved analysis aloud with the browser's voice, highlighting the sentence and word, with the same speed choice, pause and
  stop as on Sectors (the Sectors audio component is reused).
  Each IPO row has a **star** and a **drag handle**, as on Sectors: favorites are listed first under their own heading, and
  the order (drag the handle, or press the up and down arrow keys, Home or End on it) is kept within the favorites or the
  others. Both are saved per user and market in folio-portfolio-api (`GET`/`PUT /api/v1/users/{userId}/favorite-ipos/{us|india}`
  and `/ipo-order/{us|india}`, V19), by the IPO's id, so they apply in every status tab. Without a saved order the list is
  by date. The order cannot be changed while a text filter is typed or while a status failed to load, and **Reset to date
  order** removes it.
- **Notes** (`/notes`, **Notes** in the side menu on the right) has two halves: a person's own notes on the left and to-do
  lists on the right (stacked on a narrow screen; `kind` `NOTE` or `TODO` in the database). Both are square cards with a
  title; four are always there to write in and **Add note** or **Add to-do list** gives more. The one checkbox,
  before the title, marks the whole note or list as completed: it is struck through and saved at once.
  The icons on the top right of a card:
  - **Record** writes what is said while it is spoken (`DictationService`, the browser's own speech recognition: Chrome,
    Edge and Safari; Chrome and Edge send the sound to their online service). A note goes on at its end; in a to-do
    list every phrase, ended by a short pause, starts a new line. One card records at a time; typing in it, leaving the page or a
    minute of silence stops it. Only the text is saved, never the sound.
  - **Copy** copies the title and the text; **Delete** asks first when something is written.

  A card saves after a second's pause, at the end of a spoken phrase, on leaving a line and on leaving the page, shows
  **Saving…**, **Saved** or **Not saved** with **Try again**, and holds up to 20,000 characters. Only its owner sees it, the
  admin included.
- **A fund's details**: Returns beside Risk and Costs, About beside Fund house, then the managers in a row of their own. While the
  fund loads, outlines of these cards stand in their places.
- **Buying a mutual fund**: **Buy** on a row of a fund table, or on a fund's own view, opens a popup that records an investment (it
  places no order). Everything but one way to know the amount is optional: **SIP** or **lump sum**, plan (Direct or Regular), start or
  purchase date, monthly SIP amount, amount invested, units and average price (any two give the third). Entries are rows in 8081
  (`mutual_fund_purchases`, V31 and V32).
  - **A SIP goes on by itself**: 8082 works out each month's NAV and units from past NAVs (mfapi.in), so the start date and the monthly
    amount are enough. Totals from a statement count up to their date and later months are added to them. It runs until the
    person says it has stopped.
  - **Opened again, the popup shows what was saved** (the running SIP first), to change it or to add another entry. A new monthly
    amount counts from the next instalment (what the SIP came to is then kept as its totals) or, if chosen, from the start date.
  - A lump sum with a date but no units gets the units of that day's NAV. Units from past NAVs are marked as such.
- **Mutual funds on the Portfolio page** (hidden without the India market or the Mutual Funds page): a **widget** under All
  portfolios (invested, current value, profit, yearly return, SIPs per month, number of funds) and a **Mutual funds** tab. The tab lists each fund and plan with
  Buy more, Sell, Edit and Remove on one line (Edit asks which investment when a fund was bought more than once; Remove deletes all of a
  fund's investments from the database after a question), the day of the NAVs stands above the table, and it splits what the funds still
  held are worth now (sold units never count) **by category**, **by company size** (large, mid and small cap of all funds and of each fund, from the companies it holds:
  their value on NSE against the AMFI limits the stocks use; foreign companies, companies whose size is not known and cash or bonds are
  shown apart) and **by sector** (each fund's sector weights applied to
  its amount; the part a fund does not explain is a line of its own). The value is units times the latest NAV of the plan bought. An
  entry without units (no date, or past NAVs not readable) has no value and is left out of value and profit, which the page says. These amounts are the
  **Mutual funds** amount of All portfolios and the Dashboard, unless the person chose their typed amount there.
  - **Sell** records that all or some units of a fund were sold (date, units, amount received). A
    drop-down says what the box beside it is: **Units**, **Amount** or **Everything**; the other figure follows from the NAV of that day until
    another one is typed. Before saving, the popup shows the profit and what stays in the fund. The oldest units count as sold first. The purchases are never changed: what is left is
    worked out, and a fund with nothing left leaves the list, unless its SIP still runs. **Remove** is for an entry made by mistake.
  - **Sold mutual funds** follows every sale after it was made: units, invested, amount received, profit, profit % and yearly return (for less than
    a year the profit in the months held), then **Worth now** (the same units at the latest NAV) and a **Result** with the
    change since the sale (worth now against the amount received): **Good sale** (at least 5% less now), **Sold too early** (at least 5% more), **About the same** or **Too soon
    to say** (no NAV after the sale yet), per sale and in total (`fund-sale-review.ts`). Edit changes a sale and **Remove** deletes it, so
    its units are held again. The widget shows **Profit from sales**. A sale of units whose purchase is not known has no cost and is left
    out of the profit total, which the page says, but it is still followed.
  - **Patterns to learn from** checks eight habits, each marked Worth a look, Fine or Nothing yet, and opens to the funds behind it:
    **Sold too early?** (sold units at the latest NAV; from 5% more), **Against similar funds** (the fund's published 3 year return,
    or 1 year, against its category average; from 1 point behind), **Short holds** (sold units held for a year or less, with today's
    exit load; no debt funds), **Too much of the same** (two or more funds of one category, or two funds at least 50% the same;
    sectoral, thematic and similar mixed categories do not count) and **Yearly cost** (expense ratio times value, and what a Regular
    plan adds), **Winners sold, losers kept?** (10% or more below the cost), **All with one fund house** (more than 50%) and **Too small to
    matter** (below 2% each, from five funds on). The limits are in `fund-patterns.ts` and `patterns/pattern.ts`.
  - The name of a fund, held or sold, opens it with its AI analysis on the Mutual Funds page (`/mutual-funds?fund={schemeCode}`) in a new tab.
  - **Yearly return** (XIRR), per fund, in total and on the widget: the one yearly rate that explains the value from the dates and
    amounts of the purchases with units. Until the first of them is a year old it shows the profit **so far**, not scaled to a year, because a few weeks scaled to a year
    mislead; the total leaves such funds out and names them (it shows the profit so far when every fund is that young). **Held for** counts
    the months since the first purchase of what is held.
    **≈** marks a SIP without a start date, whose months follow from its totals and monthly amount. **Add the date** and **Check the date**
    (a date before the fund began) open the investment; the total leaves such funds out and names them.
  - **Companies you hold more than once**: through two or more funds, or through a fund and as an own India stock, with the amount
    behind each (fund amount times the company's weight).
  - **Overlap between funds**: for every two funds, the smaller of the two weights of each common company, added up.
  - Both use shares only (no futures, options or bonds, and not what ETFs hold) from each fund's last published portfolio. Companies
    are matched by name, as the catalog has no company code; `RENAMED` in `fund-overlap.ts` lists known name changes.
- **Mutual Funds** (`/mutual-funds`, **Mutual Funds** in the top bar) is India only and laid out like the Crypto page. On the
  left: the same menu as Crypto, with a filter (type, category, fund or fund house; it searches every fund), **Favorites / All** and
  **Home** (the landing view). **Favorites** has the **favorite funds** and the **favorite categories**, each opening its funds.
  **All** has the **fund types** (Equity, Debt, Hybrid, Commodities, Other), each opening its **categories**, each opening its funds (largest
  first, or in the user's order): one type and one category are open at a time, and a category shows 10 funds until **Show all**. **Arrange** shows a
  **drag handle** (or the arrow keys, Home and End) on categories (within their type) and funds (within their category); all have a **star**; order and favorites are saved at once in
  folio-portfolio-api (V23). A fund in the left list is one line, its name cut with … when long and shown in full as the tooltip (no
  amount or category line), so more favorite funds fit. The main area shows: the **landing view** (favorite funds, top 10 funds by size, top 10 fund houses;
  a fund house opens a table of its funds); a **category** (its fund table with search, fund house filter, sort by size, 1/3/5
  year return, expense ratio or name, 25 per page, then its **AI analysis**); or a **fund** (NAV, size, expense ratio, returns
  against the category average with rank, risk ratios, exit load, minimum SIP and lumpsum, lock-in, benchmark, managers, fund
  house, Direct and Regular plans, asset and sector allocation donuts added up from the holdings, the holdings table, then its
  **AI analysis**; **Back** returns). The AI analyses work like the ETF ones (Fetch AI, Listen) and their prompt
  carries the fund's own saved figures. Every view ends with "Data as of" and the market-risk disclaimer. The data is copied
  from Groww into folio-market-feed-svc's database by a background sync (list daily, details weekly; the page never calls
  Groww). A line on top says when a sync is running, when no funds are saved yet, and, after Groww answers **429**, that syncs
  are paused and until when, so nobody starts one that would be refused (a 429 is never retried). The first sync starts by
  itself when the catalog is empty, or from **Admin → Mutual fund sync (Groww)**; it takes about an hour. Beside a fund's name, here, on Compare
  and in a minimized analysis, icons open the fund on **Groww**, **Zerodha Coin**, **5paisa** and **ClearTax** in a new tab, found by the fund's
  Groww page name (`slug`) or ISIN; 5paisa and ClearTax do not have every fund.
- **Crypto** (`/crypto`, **Crypto** in the top bar) is US only and laid out like the ETFs page: on the left a filter (coin symbol or
  name, group name; it always searches every coin) and a **Favorites / All** toggle, which both stay on top while the menu scrolls. The menu opens on
  **Favorites** when there are any: the **favorite coins** (by ticker), then the **favorite groups**. **All** has the **coin groups** (Layer 1 blockchains,
  DeFi, Stablecoins, Meme coins…). Headings show a count and can be closed, which this browser remembers. One group is open at a time and shows its
  first 10 coins, then **Show all**. **Arrange** shows a **drag handle** on every group and coin (or the up and down arrow keys, Home and
  End) until **Done**. Every group and coin has a **star** (a starred coin also stays under its own group); order and favorites are the user's own and are saved at once (put back, with the reason, if saving fails).
  **Add group** and **Add coin** (a ticker, an optional name, and the groups to put it in) are the only ways to add; there is no
  import or export. Clicking a group or a coin shows its **AI analysis** on the right, built like the ETF type analysis: saved
  Gemini and Groq analyses show at once, **Fetch AI** writes a new one (it uses free quota), a spinner and bar show
  while the request is sent and while the provider writes, and **Listen** reads it aloud. The starting list (12 groups, 74 coins for
  user 1) was written into the database by migration V22; it is not read from a market API. Prices are not shown.
- **Compare** (`/compare`, in the top bar and the side menu) has one **US / India** toggle for both sides (`shared/ui/market-toggle.component`), which
  also decides the tabs: **Stocks**, **ETFs** and **Crypto** in the US, **Stocks**, **ETFs** and **Mutual funds** in India (one whose own page is
  off for the role is left out). An open tab the other country lacks changes to Stocks. It starts with two; **＋ Compare more** adds a third and a
  fourth, only for a role that has the switch **Compare 3 or 4** under Admin > Page and website access (admins at first). The last comparisons are buttons under
  **Recent** (kept in the browser, `recent-comparisons.ts`), and **⇄ Compare with…** in the header of every AI analysis of a stock, an ETF, a fund or a coin (page, popup or minimized window, analysed or not) opens the page in a new tab with it on
  the first side (`/compare?kind=…&market=…&id=…&name=…`). Each half has a search box over the chosen kind and country (coins: the person's own coins); changing
  the tab or the country empties them, so only like is compared with like; the page and an empty search say so. **Figures** (market values, or a fund's catalog figures) come first, then the **AI
  analysis** in the reading order of every analysis. Each figure is one row with its name in the middle: the names AIs use for
  one figure are matched (`compare-labels.ts`), figures both sides have come first, and a dash means the side has none. The
  better value is green with a ✓ only where that is clear (expense ratio, margins, returns, debt ratio), never for P/E, size
  or beta, nor for AI returns over several years (a total and a yearly figure cannot be told apart). A side with a saved
  analysis shows it and has no button. A side without one has **Fetch AI**: it looks in the
  database once more and asks an AI only when there is still nothing, with the same prompt and details (sector, watchlists, ETF types) as the
  kind's own page. The answer is saved in the same place, so both pages always show the same content, only laid out differently.
- **ETFs** (`/etfs`, **ETFs** in the top bar) is laid out like the Sectors page: **US** or **India** (chosen from the **ETFs** drop-down; `/etfs/us`, `/etfs/india`), and on the left the same menu as Crypto: a filter
  that finds ETFs by symbol or name (and types by name) among all ETFs, and **Favorites / All**. **Favorites** has the user's **favorite ETFs** (by ticker, each once) and the
  **favorite ETF types**; **All** has every **ETF type** (S&P 500, Nasdaq 100, Gold… in the US; Nifty 50, Sensex, Gold… in India), favorites too. One type is open at a
  time and shows 10 ETFs until **Show all**; a filter opens every type
  it found something in. Clicking a type also opens its **AI analysis** on the right (like the IPO analysis): saved
  analyses show at once, **Fetch AI** writes a new one (it uses free quota), and **Listen** reads it aloud. It
  is saved in the market feed service's table `etf_type_analyses` by market, type name and provider; the prompt is
  `research/prompts/etf-type-analysis-prompt.txt` there. Groq writes the main sections, Gemini also the rest (life cycle, performance,
  costs, tax…). A picked ETF shows on the right with the types it is in and its own AI analysis. On the same line, left of the
  **Gemini** and **Groq** buttons, are its research links, the same icons as on the watchlists (US: Yahoo Finance, TradingView,
  Finviz, Google Finance, image search; India: TradingView, Screener, ETF Screen, Zerodha, image search). Google Finance
  needs the listing exchange, which is looked up in the US symbol directory.
  An ETF can sit in several types. The only add button is **Add ETF type** (a name and an optional description); ETFs are
  put in types by **Import CSV**. **Arrange** shows a **drag handle** on every type and ETF (or the up and down arrow keys, Home and End): types
  move among types and an ETF within its type; the order is saved at once and put back, with the reason, if saving fails
  (not while a filter is typed). The **star** marks a favorite per user, on an ETF and on an ETF type: both are listed under
  **Favorites** and stay under **All** with a filled star, saved per user in `etf_category_favorites` (V21). Nothing can be removed from the page yet.
  **Import CSV** (the import icon; **Export CSV** is the export icon, here and on the watchlists page, with the name as tooltip and screen-reader label) reads the layout of the owner's files `USA ETFs by Type.csv` and `India ETFs by Type.csv`: the first row holds
  the ETF type names and each column below lists that type's symbols, in the order they should show. It only adds (new types,
  new ETFs, ETFs in types), so it can be run again or with another file; names are matched ignoring case, and a symbol that
  is not valid is skipped and counted. A file with the columns `kind,group,symbol` (and optional `description,name,notes`)
  is read too. **Export CSV** writes the market's types in the same column layout, so an exported file can be edited and
  imported again. Everything is saved by folio-portfolio-api under `/api/v1/etf-catalog/{us|india}` in its own tables
  `etf_categories`, `etf_funds`, `etf_category_members` and `etf_favorites` (V20; not the watchlist or research tables).
  Types, ETFs and their order are shared by all users, favorites are per user.
- **＋ Add stocks** (next to the dropdown) opens a dialog to pick stocks. Typing searches tickers and names:
  everything on NSE and the companies only on BSE (marked *BSE*) on the India page (`GET /api/india/nse/symbols`), the US
  symbol directory on the US page (`GET /api/us/nasdaq/symbols`), both on 8082 from the table `listed_symbols`. A match that
  is already in the watchlist is shown highlighted as *Already in this watchlist*, with no Add. Picking a match puts it under *Stocks to add*; **Save**
  writes them to the selected watchlist for user 1, all or none
  (`POST /api/v1/watchlists/{us|india}/{id}/items?userId=1` → `watchlist_items_usa` / `watchlist_items_india`).
- The trash icon next to a ticker's star removes that stock from the selected watchlist in the database
  after the app's own popup is confirmed; Cancel or Escape keeps it (`DELETE /api/v1/watchlists/{us|india}/{id}/items/{symbol}?userId=1`). It is hidden on
  the Favorites view.
- **Import CSV** adds to the current market: a column named like one of your existing watchlists adds its new symbols there (symbols already in it are skipped), and other columns create new watchlists. Nothing is deleted. **Export CSV** downloads all of the user's watchlists for the current market, whichever list is selected, in the same format (every watchlist name in row 1, each list's ticker symbols in its column from row 2; cells that would start a spreadsheet formula, such as `=HYPERLINK(...)`, are written as plain text) from `GET /api/v1/watchlists/export?market=…&userId=1` (8081), so the file can be imported again.

## Who can change what (role of the signed-in person)

The UI reads the role of the signed-in account (`AuthService.isAdmin`, from the sign-in tokens) and shows only what the role may do:

| Page | Everyone | Admins only |
|---|---|---|
| Sectors | Filter, read, favorite (star), drag to reorder | The **＋** Add sector button and the **＋ Add industry** button |
| ETFs | Filter, read, favorite, drag to reorder, **Export CSV** | **Import CSV** and **Add ETF type** |

A normal user does not see the buttons, and the services refuse the calls too: folio-portfolio-api answers 403 to a signed-in non-admin for adding or deleting ETF groups and ETFs, putting an ETF in a group and the CSV import; folio-market-feed-svc answers 401 or 403 unless the call carries an admin token for adding a sector or an industry (the UI sends the token on those two calls only). A call to folio-portfolio-api with no token is still let through while `ALLOW_ANONYMOUS` is true (the iOS app).

## Colours in an AI analysis

In every AI analysis (sector, stock, ETF, ETF type, IPO, crypto, mutual fund) a tailwind, strength or positive effect is green,
a headwind, weakness, red flag or negative effect is red, and neutral or average is yellow. The word is always shown with it.
A table cell of the free sections that holds only such a word becomes a coloured chip.

## Checking an AI answer (admins)

Every saved AI analysis (sector and industry, stock, ETF, ETF type, crypto, IPO, mutual fund and the stock screener's list)
has a **Raw response** button for admins beside Fetch AI. It shows the text the provider returned, one block for each
request, indented for reading or exactly as received. It is kept from the first analysis written after the button was
added; for an older one the popup says to press Fetch AI. The stock and ETF analysis popups of the watchlists also show
the research-site icons beside the name; each opens its site in a new tab.

## The order of an AI analysis

Every analysis (stock, sector, ETF, ETF type, crypto, mutual fund, IPO) follows the same line of questions, so a retail
investor can stop early and still know the main points:

1. **The verdict, and what it is**: verdict as dials, summary, key facts
2. **How it earns**: revenue split, order book, products, customers (for a fund: what is inside)
3. **Are the numbers healthy**: fundamentals, earnings, balance sheet, costs
4. **How it compares**: strengths and weaknesses, peers, moat
5. **Is the price fair**: valuation, share price or past returns
6. **What can lift it**: drivers, outlook
7. **What can go wrong**: risks, red flags
8. **News and what to check next**: news, tax, research further, long stock tables

The parts the prompts add are placed by the words of their title (`stageOf` in
`shared/components/analysis-sections/reading-stage.ts`); an unknown title goes to step 8. The iOS app has the same order
(`ReadingOrder.swift`).

## Listening to an analysis, and charts from the answer

The stock analysis (popup and stock page) has **Listen**, like the sector, ETF, crypto, IPO and mutual fund analyses: the
browser reads the report and highlights the card, sentence and word. Charts are not read. A stock analysis written from
2026-12-25 has an **Order book** card (US$ billion, or ₹ crore for India) with its history, the years of revenue it covers
and its size against the market value; the figures are the AI's estimates from training data, and a business without an
order book says so. A table column of the AI's free sections that holds amounts in one unit is drawn with bars.

A stock analysis written from 2026-12-27 also has **Clients and revenue** (each disclosed client or client group with its share),
**Partners**, and **How the business works, start to end** (the numbered steps from winning a client to collecting the money).
Its news covers the last 28 days only, for US and Indian stocks; press Fetch AI to get these on an older analysis.

## Buying from a watchlist

Each row of the US and India watchlists has a green **B** (tooltip "Buy") beside the ticker, where the Portfolio page and
that market are on for the person. It opens the portfolio's holding popup for that stock: current price, sector, number of
shares, buy price and the total investment. A stock not yet held is added (the number of shares is required); one already
held opens with its shares and average price, and saving updates it. Removing a holding stays on the Portfolio page.

## Tables

The header of every table stays while its rows scroll. The box around a table is at most as tall as the window below the
top bar and scrolls on its own (`div:has(> table)` in `styles/_tables.scss`), so a new table needs only its own `div`.
