#!/usr/bin/env bash
# Deploys the dev monitoring: logs and metrics (Loki, Grafana Alloy, Prometheus and Grafana) to Docker Desktop Kubernetes, namespace "dev".
# scripts/folio-pro.sh start k8s runs it; it can also be run alone:
#
#   bash scripts/deploy-local-logging.sh
#
# Logs then show at http://localhost:3000/d/folio-logs, user "admin". The password is GRAFANA_ADMIN_PASSWORD in the
# git-ignored .env file of this repository (see .env.example), or "admin" without it.
set -euo pipefail

readonly CONTEXT="docker-desktop"
readonly NAMESPACE="dev"
readonly SECRET="folio-grafana-admin"

ui_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
logging_root="${ui_root}/k8s/logging"

current_context="$(kubectl config current-context)"
if [[ "$current_context" != "$CONTEXT" ]]; then
  printf 'Refusing deployment: current kubectl context is %s, expected %s.\n' "$current_context" "$CONTEXT" >&2
  exit 1
fi

kubectl apply -f "${ui_root}/k8s/00-namespace.yaml"

# Read without executing the file. The password goes through pipes, never on a command line.
password=""
if [[ -f "${ui_root}/.env" ]]; then
  password="$(grep -E '^GRAFANA_ADMIN_PASSWORD=' "${ui_root}/.env" | tail -n 1 | cut -d= -f2- || true)"
  password="${password%\"}"
  password="${password#\"}"
fi
password="${password:-admin}"
printf '%s' "$password" |
  kubectl create secret generic "$SECRET" --namespace "$NAMESPACE" --from-file=password=/dev/stdin \
    --dry-run=client --output yaml | kubectl apply -f -

dashboards=()
for dashboard in "${logging_root}"/*-dashboard.json; do
  dashboards+=("--from-file=${dashboard}")
done
kubectl create configmap folio-grafana-dashboards --namespace "$NAMESPACE" \
  "${dashboards[@]}" --dry-run=client --output yaml | kubectl apply -f -
kubectl apply -f "${logging_root}/loki.yaml" -f "${logging_root}/alloy.yaml" -f "${logging_root}/prometheus.yaml" -f "${logging_root}/grafana.yaml"

# Configuration files are read at startup, so restart a component when its configuration changed.
for component in loki alloy prometheus grafana; do
  checksum="$(cat "${logging_root}/${component}.yaml" | shasum -a 256 | cut -d' ' -f1)"
  kubectl patch deployment --namespace "$NAMESPACE" "folio-${component}" --type merge --patch \
    "{\"spec\":{\"template\":{\"metadata\":{\"annotations\":{\"folio-pro/config\":\"${checksum}\"}}}}}"
done

for component in loki alloy prometheus grafana; do
  # The first run downloads the images.
  kubectl rollout status --namespace "$NAMESPACE" "deployment/folio-${component}" --timeout=600s
done

# Grafana reads the Secret only when it first creates its database, so set the password on every run.
printf '%s' "$password" |
  kubectl exec --stdin --namespace "$NAMESPACE" deployment/folio-grafana -- \
    grafana cli admin reset-admin-password --password-from-stdin >/dev/null

printf 'Dev logs: http://localhost:3000/d/folio-logs\n'
printf 'Dashboards: http://localhost:3000/d/folio-overview\n'
