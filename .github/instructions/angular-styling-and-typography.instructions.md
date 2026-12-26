---
applyTo: "src/**/*.{scss,css,html,ts}"
---

<!-- Managed by dev-standards (stacks/angular/instructions/angular-styling-and-typography.instructions.md). Edit it in https://github.com/omkarchorghe16/dev-standards and run sync.sh; local edits are overwritten. -->

# Angular styling, typography and CSS

Colours and component behaviour follow `design-language.instructions.md`.

## Before building or changing a screen

Read `design-language.instructions.md` and this file, then open `src/styles/_tokens.scss` and `_buttons.scss` and reuse
what is there. This applies to every change on screen, however small. A feature is not finished until it meets them.

- Every action button takes a class from `_buttons.scss`. No borderless or text-only button, and no new look on a page.
- Titles (`h1` to `h4`) get their size from the global styles; a page does not set it.
- `lint:all` includes a check that fails on a font size outside the type scale and on a button without a shared class.
  An app that has none adds one (for example `scripts/check-ui-standards.mjs`).

## Files

- `src/styles.scss` only `@use`s one file per area from `src/styles/`, in a fixed order: `_theme` (values),
  `_tokens` (names), `_base` (elements and layout), then feature files, then `_buttons`.
- `_theme.scss` holds colour values for dark (`:root`) and light (`:root[data-theme='light']`). `_tokens.scss` holds
  the names pages use. A new colour is added to both theme blocks and given a token, then used.
- Set `data-theme` from a small script in `index.html` before the first paint, so a light page never flashes dark.

## Tokens

- Write `var(--color-...)`, `var(--text-...)`, `var(--space-...)`, `var(--radius-...)`. No hex colour, no new font
  size and no px radius in a component or page. Exceptions, with a comment: white on a filled button, chart
  palettes (checked for colour blindness), QR codes and print styles.
- Type scale (rem): `xs` 0.72, `sm` 0.8, `md` 0.9, `lg` 1.05, `xl` 1.3, `2xl` 1.8. Page title
  `clamp(1.7rem, 2.7vw, 2.2rem)`, weight 700, letter-spacing -0.04em.
- Font: Inter Variable, self-hosted (`@fontsource-variable/inter` in `angular.json` styles), with
  `Inter, Arial, sans-serif` as fallback. No font or script from a third-party host.
- Weights: 400 body, 500-600 labels, buttons and table heads, 700 titles. Table heads are small, uppercase, muted.
- Numbers in columns are right-aligned with `font-variant-numeric: tabular-nums`.

## Layout and CSS

- Phone width up. Breakpoints: 620px (phone), 900px (tablet), 1100px (narrow desktop).
- Use grid and flex with `gap`; card grids use `repeat(auto-fit, minmax(260px, 1fr))`. No fixed widths that scroll
  the page sideways; a wide table scrolls inside its own wrapper.
- `box-sizing: border-box` everywhere. Inputs and buttons `font: inherit`.
- Class names are kebab-case and say what the thing is. Keep selectors shallow; avoid `!important` and `::ng-deep`.
- Component styles place and size things. A look used twice moves to a shared component or a global area file, which
  keeps the `anyComponentStyle` budget (warning 4 kB, error 8 kB).
- Buttons take a class from `_buttons.scss`, which alone says how buttons look.
- Focus is visible (`:focus-visible`, 2px accent outline, 2px offset).

## Formatting and checks

- Prettier: print width 140, single quotes, trailing commas. `.editorconfig`: UTF-8, 2 spaces, final newline.
- ESLint with `angular-eslint` (including template accessibility), zero warnings. A disabled rule needs a
  `-- reason`. Stylelint `stylelint-config-standard-scss` with `color-no-hex` (theme and tokens files excluded).
- Provide `npm run lint:all` (ESLint, stylelint, Prettier check) and run it in CI. When old code cannot be fixed at
  once, count the violations and let the count only go down.
