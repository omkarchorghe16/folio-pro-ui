# Long-term to-do list

Things the owner has decided to do later. Nothing here is built; when one starts, move it to the docs of the screen or
service it becomes (`docs/screens.md`, `docs/code-map.md`) and delete it from here.

## Planned for the future

| Item | What it means | Notes |
|---|---|---|
| Default watchlist | A Settings choice of which watchlist (US or India, and which list) opens first. | Not shown on the Settings page until built. |
| Notifications | Price alerts, a daily portfolio summary and an evening market digest, with switches on the Settings page. | Needs a real alert system and an email or push service first; today nothing sends them, so no switches are shown. |
| Two-factor sign-in | A second step at sign in (authenticator app or one-time code). | A project of its own in folio-accounts-api and the sign in page. Biggest security addition. |

## Decided, not yet visible

| Item | State |
|---|---|
| Delete my account | The backend is done and soft (`DELETE /api/v1/accounts/me` marks the account `DELETED`, ends every sign in, keeps the data). There is no screen for it on purpose; add one only when asked. |

## Not decided yet

| Item | Question |
|---|---|
| Theme (light or dark) | The app is dark only. A theme choice touches every page's colors, so it needs a decision first. |
