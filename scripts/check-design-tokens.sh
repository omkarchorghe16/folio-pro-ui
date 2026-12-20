#!/usr/bin/env bash
# Design token ratchet (docs/design-system.md): the number of raw hex colours, --c-xxxxxx palette names and off-scale border radii
# in pages and components may only go down. Lower the numbers in scripts/design-token-baseline.txt when you migrate some.
# Usage: bash scripts/check-design-tokens.sh [--update]
set -euo pipefail
cd "$(dirname "$0")/.."
files() { find src/app src/styles -type f \( -name '*.scss' -o -name '*.html' -o -name '*.ts' \) ! -name '*.spec.ts' \
  ! -name '_theme.scss' ! -name '_tokens.scss' ! -name '_report-print.scss' ! -name 'sector-charts.ts'; }
hex=$(files | xargs grep -hoE '#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b' 2>/dev/null | wc -l | tr -d ' ')
palette=$(files | xargs grep -hoE 'var\(--c-[0-9a-f]+' 2>/dev/null | wc -l | tr -d ' ')
radius=$(files | xargs grep -hoE 'border-radius: *[0-9]+px' 2>/dev/null | wc -l | tr -d ' ')
current="hex=$hex palette=$palette radius=$radius"
if [ "${1:-}" = "--update" ]; then echo "$current" > scripts/design-token-baseline.txt; echo "baseline set: $current"; exit 0; fi
read -r bhex bpal brad < <(sed 's/[a-z]*=//g' scripts/design-token-baseline.txt)
status=0
[ "$hex" -le "$bhex" ] || { echo "design tokens: raw hex colours rose from $bhex to $hex; use a var(--color-...) token"; status=1; }
[ "$palette" -le "$bpal" ] || { echo "design tokens: --c-xxxxxx palette uses rose from $bpal to $palette; use a semantic token"; status=1; }
[ "$radius" -le "$brad" ] || { echo "design tokens: px border radii rose from $brad to $radius; use var(--radius-sm|md|pill)"; status=1; }
[ $status -eq 0 ] && echo "design tokens: ok ($current; baseline $(cat scripts/design-token-baseline.txt))"
exit $status
