# Folio Pro Angular app — guide for Claude Code

`README.md` starts with a table of the URLs and commands. Read `docs/INDEX.md` to find the one file that answers a
question (`docs/code-map.md` maps each screen to its files, service and endpoint); do not read the whole README.

## Database

Local and dev (Docker, and Kubernetes namespace `dev`) use one database: `folio_pro` on the Mac's PostgreSQL.
Never create another one in Docker or Kubernetes (no database service, StatefulSet or volume). Tests keep their
throwaway databases.

## Rules

Before any code change, use the `angular-coding-standards` skill
(`.claude/skills/angular-coding-standards/SKILL.md`). It loads the project rules, which live in
`.github/` and are shared with GitHub Copilot:

- `.github/copilot-instructions.md`: product context and the list of rule files.
- `.github/instructions/project.instructions.md`: rules for this app only (backends and proxy paths,
  `ShellComponent`, change detection, watchlist columns, verification, docs).
- `.github/instructions/*.instructions.md` (the rest): shared change-hygiene, Angular coding, UI and
  accessibility rules.
- `.github/skills/*/SKILL.md`: workflows for components, HTTP services and testing.

### Diagrams and coverage lists move with every feature

Every feature or change updates `public/architecture/index.html` (shown on Admin > **Architecture**) and, for the
backends' endpoint list, `src/app/core/admin/api-coverage.ts`, in the same commit; the pending-work lists on that page (`src/app/core/admin/todo-items.ts`) mirror `docs/long-term-todo.md` and the iOS `docs/roadmap.md`. Details: "Architecture diagram and API coverage" in
`.github/instructions/project.instructions.md`.

### Where to change a rule

- Rules for this app only: edit `project.instructions.md` or `copilot-instructions.md` here.
- Shared rules and skills: every file that starts with a `Managed by dev-standards` comment, plus
  `.claude/skills/angular-coding-standards`, is copied from
  https://github.com/omkarchorghe16/dev-standards (cloned at `../dev-standards`) and listed in
  `.github/dev-standards.lock`. Do not edit those copies here. Change them in `../dev-standards`, then
  run `./sync.sh --all` there and commit the result in each repository.
- `../dev-standards/sync.sh --check .` (run from this repository) reports drift.

## Commands

```bash
npm start                                   # ng serve on 4200 with proxy.conf.json
npx ng build                                # production build; must have no errors or budget warnings
npm test                                    # unit tests
npm run test:coverage                       # unit tests plus the coverage gate
npm run e2e                                 # Playwright smoke tests (every screen, backends stubbed)
npm run docs:check                          # docs match the routes, services and links
npm run lint:all                            # ESLint, stylelint, Prettier check and the design token ratchet (CI runs it)
npm run format                              # Prettier fix for src, e2e and root .ts files
npx tsc --noEmit -p tsconfig.app.json --noUnusedLocals --noUnusedParameters
docker compose up --build -d                # UI + both backends in Docker, http://localhost:8080
bash scripts/deploy-local-k8s.sh            # all three to Docker Desktop Kubernetes, http://localhost:8090
bash scripts/folio-pro.sh start k8s|docker  # one-click start (IntelliJ: Start All ...); stop k8s|docker
bash scripts/folio-pro.sh logs k8s|docker   # follow all logs; add "errors" for warnings and failures only
bash scripts/deploy-local-logging.sh        # dev log viewer, http://localhost:3000 (admin / admin by default)
```

`npm test` runs the unit tests (Vitest).

## Related repositories (siblings in ../)

- `folio-portfolio-api` (8081): portfolio entries, stock holdings, watchlists, favorites, CSV import, column preferences. Flyway
  migrations; keep its H2 `test-schema.sql` in step.
- `folio-market-feed-svc` (8082): Finnhub and FMP (US) and Tapetide/Upstox (India) market data, combined under
  `/api/market` (also `/api/us`, `/api/fmp`, `/api/india`), plus sectors and news digests.

## Before debugging "no data" problems

On the dev environment, start with the logs: http://localhost:3000/d/folio-logs, and search for the failed request's
`X-Request-ID`. Provider limits (FMP, Tapetide, Finnhub, Upstox) show there as warnings.

Check that each process was started after the relevant change (`lsof -nP -iTCP:<port> -sTCP:LISTEN`,
then `ps -o lstart= -p <pid>`). `ng serve` loads `proxy.conf.json` only at startup, and the backends
apply migrations and CORS settings only at startup. A `200` whose body is `<!doctype html>` means the
dev server is not proxying that path.
