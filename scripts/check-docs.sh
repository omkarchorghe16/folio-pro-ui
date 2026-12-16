#!/usr/bin/env bash
# Checks that the docs match the code. Run from the repository root: npm run docs:check
#   1. every route in src/app/app.routes.ts is listed in docs/code-map.md
#   2. every service in src/app/core/*/ is listed in docs/code-map.md
#   3. every relative link in README.md and docs/*.md points at a file that exists
#   4. with a base ref (pull requests): a changed route file or service needs a changed docs/code-map.md
#      usage: bash scripts/check-docs.sh [base-ref]     e.g. origin/main
set -uo pipefail
cd "$(dirname "$0")/.."

map=docs/code-map.md
fail=0
problem() { printf 'docs check: %s\n' "$1" >&2; fail=1; }

# 1. routes
while read -r path; do
  [[ -z "$path" || "$path" == '**' ]] && continue
  grep -qF "/$path" "$map" || problem "route /$path (src/app/app.routes.ts) is not in $map"
done < <(sed -nE "s/.*[{ ]path: '([^']*)'.*/\1/p" src/app/app.routes.ts)

# 2. services
for file in src/app/core/*/*.service.ts; do
  [[ -e "$file" ]] || continue
  name=$(basename "$file" .service.ts)
  grep -qF "$name" "$map" || problem "service $file is not in $map"
done

# 3. links
for doc in README.md docs/*.md; do
  while read -r link; do
    target=${link%%#*}
    [[ -z "$target" ]] && continue
    [[ -e "$(dirname "$doc")/$target" ]] || problem "$doc links to $link, which does not exist"
  done < <(grep -oE '\]\([^)#:]+(#[^)]*)?\)' "$doc" | sed -E 's/^\]\(//; s/\)$//')
done

# 4. changed code needs a changed map
if [[ -n "${1:-}" ]]; then
  changed=$(git diff --name-only "$1"...HEAD 2>/dev/null) || { problem "cannot compare with $1"; changed=''; }
  if grep -qE '^src/app/(app\.routes\.ts|core/[^/]+/[^/]+\.service\.ts)$' <<<"$changed" && ! grep -qxF "$map" <<<"$changed"; then
    problem "a route or service changed, but $map did not; update it (see docs/INDEX.md)"
  fi
fi

[[ $fail -eq 0 ]] && echo 'docs check: ok'
exit $fail
