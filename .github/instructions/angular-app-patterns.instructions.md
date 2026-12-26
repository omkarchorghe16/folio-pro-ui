---
applyTo: "src/**/*.ts"
---

<!-- Managed by dev-standards (stacks/angular/instructions/angular-app-patterns.instructions.md). Edit it in https://github.com/omkarchorghe16/dev-standards and run sync.sh; local edits are overwritten. -->

# Angular application patterns

Patterns every application starts with. File layout and component rules are in `angular-coding-standards`.

## Shared building blocks

- `shared/ui/`: card, dialog, badge (tones: neutral, info, positive, negative, warning), read-only data table, empty
  state, error banner. Use these before writing new markup. An optional `/admin/design` page shows every token and
  shared component in both themes.
- `shared/pipes/`: date and number pipes that follow the person's saved format choice; no fixed locale in a page.
- `core/format/`: one function decides up/down/neutral for a change value, used by every screen.
- A shell component owns navigation; pages do not rebuild it. Routes load with `loadComponent` when large.

## HTTP

- One policy interceptor, after the sign-in interceptor: reads (GET) retry twice with back-off on 0/502/503/504 and
  time out; identical concurrent reads are sent once; rarely changing reads are kept about a minute; any write clears
  what was kept. Writes are never retried or timed out automatically.
- Error bodies are RFC 9457 problems; show `detail` (4xx) or a fixed sentence with the `X-Request-ID` (5xx), through
  one helper.
- Sign in: a route guard on every private page, the token added by an interceptor only to services that need it, a
  401 ends the session and goes to the login page. The server decides access; hiding a link is not protection.
- A polled job (the server is still working) shows progress and disables the button that started it.

## Serving

- nginx drops every inherited `add_header` in a `location` that sets one of its own. Repeat the security headers
  (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`) there, or include them from
  one file, and check them on `/` and on a page address, not only on the health check.

## State

- Components are `OnPush`; data that changes later lives in `signal`s, and arrays, sets and maps are replaced, not
  changed in place.
- A save queue sends one change at a time so the last one wins; an optimistic change (a star, a move) is put back and
  reported when saving fails.

## Gates

- Unit tests (Vitest) with coverage thresholds, Playwright smoke and flow tests with stubbed backends, an axe
  accessibility test over the screens in both themes, `lint:all`, and bundle budgets (initial 500 kB warning).
