#!/usr/bin/env bash
# Deploys the dev log viewer (Loki, Grafana Alloy and Grafana) to Docker Desktop Kubernetes, namespace "dev".
# scripts/folio-pro.sh start k8s runs it; it can also be run alone:
#
#   bash scripts/deploy-local-logging.sh
#
# Logs then show at http://localhost:3000/d/folio-logs (user "admin"; see the README for the password).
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

# A random password, created once and kept. It is passed through a pipe, not on a command line.
if ! kubectl get secret --namespace "$NAMESPACE" "$SECRET" >/dev/null 2>&1; then
  printf '%s' "$(openssl rand -hex 16)" |
    kubectl create secret generic "$SECRET" --namespace "$NAMESPACE" --from-file=password=/dev/stdin
fi

kubectl create configmap folio-grafana-dashboards --namespace "$NAMESPACE" \
  --from-file="${logging_root}/folio-logs-dashboard.json" --dry-run=client --output yaml | kubectl apply -f -
kubectl apply -f "${logging_root}/loki.yaml" -f "${logging_root}/alloy.yaml" -f "${logging_root}/grafana.yaml"

# Configuration files are read at startup, so restart a component when its configuration changed.
for component in loki alloy grafana; do
  checksum="$(cat "${logging_root}/${component}.yaml" | shasum -a 256 | cut -d' ' -f1)"
  kubectl patch deployment --namespace "$NAMESPACE" "folio-${component}" --type merge --patch \
    "{\"spec\":{\"template\":{\"metadata\":{\"annotations\":{\"folio-pro/config\":\"${checksum}\"}}}}}"
done

for component in loki alloy grafana; do
  # The first run downloads the images.
  kubectl rollout status --namespace "$NAMESPACE" "deployment/folio-${component}" --timeout=600s
done

printf 'Dev logs: http://localhost:3000/d/folio-logs\n'
