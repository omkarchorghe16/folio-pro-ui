---
applyTo: "src/**/*.ts"
---

<!-- Managed by dev-standards (stacks/angular/instructions/angular-coding-standards.instructions.md). Edit it in https://github.com/omkarchorghe16/dev-standards and run sync.sh; local edits are overwritten. -->

# Angular coding standards

## Structure

- Use standalone components, strict TypeScript and SCSS. Organize code by feature:
  - `core/<area>/`: the services and models of one area; cross-cutting HTTP helpers in `core/http/`.
  - `features/<feature>/`: a routed page with its own components, store and pure helpers.
  - `shared/components/` (reusable UI), `shared/state/` (state logic more than one page uses) and
    `shared/utils/` (pure functions).
- File names are kebab-case with a type suffix: `watchlists.component.ts`,
  `fmp-profiles.service.ts`. Classes are `<Name>Component` / `<Name>Service`; selectors use the
  `app-` prefix.
- Write current Angular: `input()`, `output()`, `model()`, `signal()`, `computed()`, `inject()`, `@if`/`@for` with
  `track`, `@defer`. No `*ngIf`, `*ngFor`, NgModules or `[ngClass]` in new code. An older file that still has `@Input()` or
  constructor injection is moved as a whole when it is changed for another reason, not half of it.

## Readable files

- One job per file. The component class holds view state and what the user does. Data with its
  loading and saving goes in a store (`<feature>-store.ts`, `@Injectable()` listed in the
  component's `providers`); rules that need no Angular go in a plain `.ts` file; a block of the
  template with its own state becomes a child component.
- Split a component or store when its file passes about 300 lines. Do not split only to meet the
  number: each part needs a name that says what it does.
- Before writing a second copy of list, drag, save-queue or favorite logic, move the first one to
  `shared/` and use it from both pages.
- A template over about 40 lines goes in `<name>.component.html`, styles over about 6 lines in
  `<name>.component.scss`. Global styles are one file per area (`src/styles/_<area>.scss`).

## Types

- No `any`. Use `unknown` plus narrowing for untyped data, and typed interfaces for API payloads in
  `core/<area>/`, next to the service that owns them.
- Represent missing backend values as `null`/`undefined`, never as `0` or an empty string.

## HTTP and data

- All HTTP access lives in typed `@Injectable({ providedIn: 'root' })` services under
  `core/<area>/`. Components never build URLs or call `HttpClient`.
- Base URLs come from `environment` files or relative paths served by the dev proxy; never
  hard-code `localhost` hosts in services.
- Return typed `Observable<T>` from services; map backend DTOs to view models in the service or a
  pure helper, not in templates.
- Surface load and save failures to the user (a status or error message), not only in the console.
  Do not leave verbose `console` logging of request or response payloads in committed code.
- Unsubscribe from long-lived streams (`takeUntilDestroyed`, `async` pipe); one-shot HTTP calls may
  be subscribed directly.
- No secrets or API keys in the frontend; provider keys stay in the backends.

## Change detection

- Components are `OnPush` (the default since Angular 22). Whatever changes after an HTTP call, a timer or a pointer move
  lives in a `signal`; derived values are `computed()`, not a second field kept in step by hand.
- `ChangeDetectionStrategy.Eager` and `markForCheck()` hide a missing signal: do not add them. No code relies on zone.js
  (`NgZone.onStable`, a `setTimeout` to force a refresh), so an app can go zoneless.
- `effect()` is for the outside world (storage, a chart library, the document title), never to copy one signal to another.

## Verifying changes

- `npx ng build` finishes without errors or budget warnings.
- `npx tsc --noEmit -p tsconfig.app.json --noUnusedLocals --noUnusedParameters` reports nothing.
- If the dev proxy (`proxy.conf.json`) changed, restart `ng serve`; it reads the file only at
  startup.
