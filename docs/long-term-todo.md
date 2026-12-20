# Pending work on the web app

What is not done yet, as of 2026-12-19, grouped by what is needed to start it. Nothing in the first three sections is
built; when one starts, move it to the docs of the screen or service it becomes (`docs/screens.md`, `docs/code-map.md`)
and delete it from here. Update this file in the same commit that finishes or adds an item.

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
