# Design system

One set of names for colour, type, spacing and corners, so every page looks the same and a change is made once. The tokens are in
`src/styles/_tokens.scss`; the palette behind them (a dark and a light value for each) is in `src/styles/_theme.scss`.

## Rules for a page or component

- Colour: `var(--color-...)` only. Never a hex colour, and never a `--c-xxxxxx` name (those are the palette). Need a colour that has no token? Add the token
  in `_tokens.scss` (and its palette entry in both blocks of `_theme.scss`), then use it.
- Corners: `var(--radius-sm)` (controls, cells), `var(--radius-md)` (cards, dialogs), `var(--radius-pill)` (badges, pills). `50%` for circles.
- Type: `var(--text-xs|sm|md|lg|xl|2xl)`. Font is Inter Variable, self-hosted.
- Spacing: `var(--space-1..6)` (4, 8, 12, 16, 24, 32 px).
- Breakpoints (written as numbers): 620px phone, 900px tablet, 1100px narrow desktop.
- Exceptions on purpose: white on coloured buttons, the chart palette (`sector-charts.ts`), the QR code, the print styles (`_report-print.scss`).

## Tokens

| Group | Tokens |
|---|---|
| Surfaces | `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-surface-sunken` |
| Lines | `--color-border`, `--color-border-strong` |
| Text | `--color-text`, `--color-text-strong`, `--color-text-muted`, `--color-link` |
| Brand and state | `--color-primary`, `--color-accent`, `--color-positive`, `--color-negative`, `--color-danger-text` |
| Primary at a strength | `--color-primary-a5`, `-a9`, `-a12`, `-a14`, `-a20`, `-a25`, `-a33`, `-a40` (percent opacity) |
| Other | `--shadow-raised`, `--text-*`, `--space-*`, `--radius-*` |

## Gain, loss, good, bad

One rule, so a number never changes colour from screen to screen:

- Decide the direction with `changeTone(value)` (`core/format/change-tone.ts`): above zero `up`, below zero `down`, zero or missing `neutral`. `changeArrow(value)` gives ▲ or ▼.
- Colours: `--color-positive` and `--color-negative` for bars, dots and tones; `--color-positive-text` and `--color-danger-text` for text and numbers on a surface;
  `--color-positive-tint` and `--color-negative-tint` behind a badge. Success messages are `--color-positive-text`, failures `app-error-banner`.
- Colour is never the only signal: keep the sign, an arrow or a word next to it.

## Design guide page

Admin > Design (`/admin/design`, `AdminDesignPageComponent`, token list in `core/admin/design-tokens.ts`) shows every token and shared component in the current theme.
Use the theme button in the top bar to check both. Add a token to `_tokens.scss` and to that list together.

## Checks

`npm run lint:all` runs ESLint (Angular rules and template accessibility), stylelint (no raw hex colours), the Prettier check (`npm run format` fixes) and the token ratchet; CI runs it before the build.
`e2e/accessibility.spec.ts` runs axe on 22 screens in both themes. Filled buttons use `--color-primary-solid` (white on `--color-primary` is only 3.2:1).

## Shared components (`src/app/shared/ui/`)

Use these instead of writing the pattern again; they already follow the tokens, keyboard and screen reader rules.

| Component | Use |
|---|---|
| `app-card` | A bordered panel with an optional heading. |
| `app-dialog` | A modal on the native `<dialog>`: `heading`, `dismissible`, `size` (`wide` for a big text box), `(closed)`; the content brings its own `<footer>` of buttons. Used by every popup: sector (add, delete), admin (add, prompt, People and recovery), ETF, crypto, the dashboard dialogs (portfolio entry, stock holding, portfolio breakdown) and add to watchlist; new dialogs start here. |
| `app-confirm` | The app's own confirm popup, used instead of `window.confirm`: a `ConfirmState` asks a question (`heading`, `text`, `action`, `onConfirm`). Cancel has the focus; the action is red unless `destructive` is false. |
| `app-badge` | A small pill; `tone` is neutral, info, positive, negative or warning. |
| `app-choice-toggle` | **The one look for this or that**: two to five short choices side by side, the chosen one filled (`options`, `value`, `label`, `disabled`, `(chosen)`). Owner's standard since 2027-01-01, taken from the Portfolio calculators. |
| `app-market-toggle` | The same control for **US / India** (`market`, `markets`, `label`, `(chosen)`). Every country switch on a page or in a popup uses it. |
| `app-data-table` | A read-only text table with a hidden caption and the first column as row header. |
| `app-tab-bar` | A row of tabs with arrow keys, Home and End; the page brings one `role="tabpanel"` element. Used by Portfolio. |
| `app-empty-state` | Title, hint and an optional action when there is nothing to show. |
| `app-error-banner` | A red failure message announced as an alert; renders nothing when empty. |

For AI analyses (`shared/components/analysis-visuals/`):

| Component | Use |
|---|---|
| `app-verdict-dials` | Levels of a verdict as half-circle dials (`dialOf(label, scale, level)`); an unknown level has no needle. |
| `app-fact-tiles` | Figures: the number large, its unit small, a bar only for a part of a whole. |
| `app-return-bars` | Gains and losses by period from one zero line, one or more series with a legend. |
| `app-figure-bars` | One measure of several names, or of years as columns (`isColumns`); `isOwn` marks the subject among its peers. |
| `app-holding-bars` | Holdings with their weight, stock links and add to watchlist. |
| `app-risk-ladder`, `app-split-strip`, `app-level-meter` | Risks from high to low; one whole split into parts; low, medium or high as three steps with the word. |
| `app-point-cards` | Short findings with a mark: `good`, `bad`, `look` (to look into) or `note`. |
| `app-analysis-text` | A text with its main sentence first and the rest in short paragraphs. |

A popup that is not an `app-dialog` yet closes from its backdrop with `(appBackdropClick)` (`shared/directives/backdrop-click.directive.ts`).

Not moved yet: the portfolio breakdown dialog (`dashboard-dialog`, its own header with a close button), the roughly 80 `.research-error`, `.field-error`, `.form-error` and `.modal-error` messages, and the older `.badge`, `.chip`, `.age-badge` and `.empty-state` styles
(see `docs/long-term-todo.md`).

## The ratchet

`npm run tokens:check` (`scripts/check-design-tokens.sh`) counts raw hex colours, `--c-xxxxxx` uses and px radii in pages and components and fails if any
number rises above `scripts/design-token-baseline.txt`. When you migrate some, lower the baseline with `bash scripts/check-design-tokens.sh --update`.

## Still to do

See "Improvement programme" in `docs/long-term-todo.md`: the remaining palette uses (about 200, many near duplicates such as `#94a1b7`, `#8d9ab0` and `#92929d` for muted
text), the font-size and spacing migration of existing pages, stylelint, shared components and the `/admin/design` guide page.
