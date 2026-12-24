#!/usr/bin/env bash
# Builds and deploys all of Folio Pro (both backends and this UI) to Docker Desktop Kubernetes, namespace "dev".
#
#   bash scripts/deploy-local-k8s.sh [image-tag]     # tag defaults to "local-<date and time>"
#
# Each run needs a new tag: the manifests pull only missing images (IfNotPresent), so the cluster can keep running
# its cached copy of a reused tag instead of the new build. After a successful deploy the script removes the older
# "local-<date and time>" images. It keeps this run's images, other tags (Docker Compose uses "local") and the
# pipeline's commit images, which the pipeline removes itself.
#
# Needs the sibling repositories ../folio-portfolio-api, ../folio-market-feed-svc and ../folio-accounts-api, and their ignored secret
# files: ../folio-portfolio-api/application-k8s.env and ../folio-market-feed-svc/application-secrets.yml.
# Each backend is deployed and smoke-tested by its own scripts/deploy-local-k8s.sh. The app then opens at
# http://localhost:8090 (LoadBalancer service).
set -euo pipefail

tag="${1:-local-$(date +%Y%m%d%H%M%S)}"
if [[ $# -gt 1 || ! $tag =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]]; then
  printf 'Usage: bash scripts/deploy-local-k8s.sh [local-image-tag]\n' >&2
  exit 2
fi

for command_name in kubectl docker curl; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    printf '%s is required for local Kubernetes deployment.\n' "$command_name" >&2
    exit 1
  fi
done

ui_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
portfolio_root="$(cd "${ui_root}/.." && pwd)/folio-portfolio-api"
market_feed_root="$(cd "${ui_root}/.." && pwd)/folio-market-feed-svc"
accounts_root="$(cd "${ui_root}/.." && pwd)/folio-accounts-api"
image="folio-pro-ui:${tag}"
port_forward_pid=""
port_forward_log=""

cleanup() {
  if [[ -n "$port_forward_pid" ]]; then
    kill "$port_forward_pid" 2>/dev/null || true
    wait "$port_forward_pid" 2>/dev/null || true
  fi
  if [[ -n "$port_forward_log" ]]; then
    rm -f "$port_forward_log"
  fi
}
trap cleanup EXIT

current_context="$(kubectl config current-context)"
if [[ "$current_context" != "docker-desktop" ]]; then
  printf 'Refusing deployment: current kubectl context is %s, expected docker-desktop.\n' "$current_context" >&2
  exit 1
fi

# Check everything the backend scripts need before spending time on image builds.
for required in \
  "${portfolio_root}/scripts/deploy-local-k8s.sh" \
  "${market_feed_root}/scripts/deploy-local-k8s.sh" \
  "${accounts_root}/scripts/deploy-local-k8s.sh"; do
  if [[ ! -f "$required" ]]; then
    printf 'Missing %s. Clone the backend repositories next to folio-pro-ui.\n' "$required" >&2
    exit 1
  fi
done
for secret_file in \
  "${APP_SECRETS_FILE_PORTFOLIO:-${portfolio_root}/application-k8s.env}" \
  "${APP_SECRETS_FILE_MARKET_FEED:-${market_feed_root}/application-secrets.yml}"; do
  if [[ ! -s "$secret_file" ]]; then
    printf 'Missing or empty %s. See the Kubernetes section of that repository README.\n' "$secret_file" >&2
    exit 1
  fi
done

printf '==> Building images (tag %s)\n' "$tag"
docker build --tag "folio-pro-api:${tag}" "$portfolio_root"
docker build --tag "folio-market-feed-svc:${tag}" "$market_feed_root"
docker build --tag "folio-accounts-api:${tag}" "$accounts_root"
docker build --tag "$image" "$ui_root"

printf '==> Deploying folio-portfolio-api\n'
APP_SECRETS_FILE="${APP_SECRETS_FILE_PORTFOLIO:-${portfolio_root}/application-k8s.env}" \
  bash "${portfolio_root}/scripts/deploy-local-k8s.sh" "$tag"

printf '==> Deploying folio-market-feed-svc\n'
APP_SECRETS_FILE="${APP_SECRETS_FILE_MARKET_FEED:-${market_feed_root}/application-secrets.yml}" \
  bash "${market_feed_root}/scripts/deploy-local-k8s.sh" "$tag"

printf '==> Deploying folio-accounts-api\n'
bash "${accounts_root}/scripts/deploy-local-k8s.sh" "$tag"

printf '==> Deploying folio-pro-ui\n'
kubectl apply -f "${ui_root}/k8s/00-namespace.yaml"
kubectl apply -f "${ui_root}/k8s/service.yaml"
sed "s|folio-pro-ui:REPLACE_WITH_LOCAL_TAG|${image}|" "${ui_root}/k8s/deployment.yaml" | kubectl apply -f -
kubectl rollout restart --namespace dev deployment/folio-pro-ui
kubectl rollout status --namespace dev deployment/folio-pro-ui

# Keep the Mac's disk in check: the image just deployed and the one before it stay (images in use are kept too).
{ docker images "${image%:*}" --format '{{.CreatedAt}}|{{.Tag}}' | sort -r | cut -d'|' -f2 \
    | grep -vxE "<none>|local|previous|${image##*:}" | tail -n +2 || true; } \
  | while read -r old_tag; do docker rmi "${image%:*}:${old_tag}" >/dev/null 2>&1 || true; done
# Build cache: drop the least recently used beyond 10 GB, so recent builds are still reused.
docker builder prune --all --force --max-used-space 10GB >/dev/null 2>&1 || true

port_forward_log="$(mktemp)"
kubectl port-forward --address 127.0.0.1 --namespace dev \
  service/folio-pro-ui 18090:8090 >"$port_forward_log" 2>&1 &
port_forward_pid=$!

for _ in {1..30}; do
  if grep -Fq 'Forwarding from 127.0.0.1:18090' "$port_forward_log"; then
    break
  fi
  if ! kill -0 "$port_forward_pid" 2>/dev/null; then
    cat "$port_forward_log" >&2
    printf 'Unable to start the Kubernetes port-forward for the smoke test.\n' >&2
    exit 1
  fi
  sleep 1
done

# The UI, then one read-only call through nginx to each backend. The Origin header makes the backends apply their
# CORS check, as they do for the browser's requests.
for path in / /api/v1/watchlists?market=USA /api/digest/health /api/v1/registration/options; do
  passed=false
  for _ in {1..15}; do
    # Without a token the portfolio API answers 401 (ALLOW_ANONYMOUS=false): that proves nginx reached it.
    code=$(curl --connect-timeout 2 --max-time 10 --silent --output /dev/null --write-out '%{http_code}' \
      --header 'Origin: http://127.0.0.1:18090' "http://127.0.0.1:18090${path}" || true)
    if [[ $code =~ ^2 || ( $path == /api/v1/watchlists* && $code == 401 ) ]]; then
      passed=true
      break
    fi
    sleep 2
  done
  if [[ "$passed" != true ]]; then
    printf 'Smoke test failed: http://127.0.0.1:18090%s\n' "$path" >&2
    exit 1
  fi
  printf 'Smoke test passed: %s\n' "$path"
done

# Only after every smoke test passed. Timestamps newer than this run's belong to a run that started later.
printf '==> Removing older local images\n'
for repository in folio-pro-api folio-market-feed-svc folio-accounts-api folio-pro-ui; do
  kept_previous=false
  while read -r old_tag; do
    [[ $old_tag =~ ^local-[0-9]{14}$ && $old_tag != "$tag" ]] || continue
    if [[ $tag =~ ^local-[0-9]{14}$ && $old_tag > $tag ]]; then
      continue
    fi
    # The newest of the older builds stays, to go back to.
    if [[ $kept_previous == false ]]; then
      kept_previous=true
      continue
    fi
    if docker rmi "${repository}:${old_tag}" >/dev/null 2>&1; then
      printf 'Removed %s:%s\n' "$repository" "$old_tag"
    else
      printf 'Could not remove %s:%s; it may still be in use.\n' "$repository" "$old_tag"
    fi
  done < <(docker images "$repository" --format '{{.Tag}}' | sort -r)
done

printf 'Folio Pro is running on Docker Desktop Kubernetes: http://localhost:8090\n'
