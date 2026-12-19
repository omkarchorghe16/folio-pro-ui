#!/usr/bin/env bash
# Starts or stops all of Folio Pro (UI, folio-portfolio-api, folio-market-feed-svc, folio-accounts-api) on this Mac with one command.
# The IntelliJ run configurations in .run/ ("Start All (Kubernetes)", "Start All (Docker Compose)", ...) call it.
#
#   bash scripts/folio-pro.sh start k8s       # Docker Desktop Kubernetes, opens http://localhost:8090
#   bash scripts/folio-pro.sh start docker    # Docker Compose, opens http://localhost:8080
#   bash scripts/folio-pro.sh stop k8s        # scales the three Deployments to 0 (nothing is deleted)
#   bash scripts/folio-pro.sh stop docker     # stops the Compose containers (nothing is deleted)
#
#   bash scripts/folio-pro.sh logs k8s        # follows the logs of all three apps (Ctrl+C to stop)
#   bash scripts/folio-pro.sh logs k8s errors # only warnings, errors with stack traces and failed requests
#   (the same with "docker" for the Compose containers)
#
# "start" opens Docker Desktop and the Homebrew PostgreSQL if they are not running, stops the other setup so the
# market-feed scheduler never runs twice (duplicate digests), builds the images and deploys or starts everything.
set -euo pipefail

# An IDE's run button may not inherit the shell profile's PATH.
export PATH="/opt/homebrew/bin:/usr/local/bin:${HOME}/.docker/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"

readonly K8S_CONTEXT="docker-desktop"
readonly K8S_NAMESPACE="dev"
K8S_DEPLOYMENTS=(folio-pro-ui folio-pro-api folio-market-feed-svc folio-accounts-api)
# The log viewer (scripts/deploy-local-logging.sh).
LOGGING_DEPLOYMENTS=(folio-grafana folio-prometheus folio-alloy folio-loki)
readonly LOGS_URL="http://localhost:3000/d/folio-logs"
readonly K8S_URL="http://localhost:8090"
readonly COMPOSE_URL="http://localhost:8080"

usage() {
  printf 'Usage: bash scripts/folio-pro.sh <start|stop> <k8s|docker>\n' >&2
  printf '       bash scripts/folio-pro.sh logs <k8s|docker> [errors]\n' >&2
  exit 2
}

[[ $# -eq 2 || ($# -eq 3 && $1 == logs && $3 == errors) ]] || usage
action="$1"
target="$2"
filter="${3:-all}"
[[ "$action" == start || "$action" == stop || "$action" == logs ]] || usage
[[ "$target" == k8s || "$target" == docker ]] || usage

ui_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
workspace_root="$(cd "${ui_root}/.." && pwd)"
portfolio_root="${workspace_root}/folio-portfolio-api"
market_feed_root="${workspace_root}/folio-market-feed-svc"
accounts_root="${workspace_root}/folio-accounts-api"

step() {
  printf '\n==> %s\n' "$*"
}

fail() {
  printf '\n%s\n' "$*" >&2
  exit 1
}

open_url() {
  if command -v open >/dev/null 2>&1; then
    open "$1" || true
  fi
}

# Prints KEY's value from a KEY=value file without executing the file.
read_env_value() {
  local file="$1" key="$2" value
  value="$(grep -E "^${key}=" "$file" | tail -n 1 | cut -d= -f2- || true)"
  value="${value%\"}"
  value="${value#\"}"
  printf '%s' "$value"
}

docker_running() {
  docker info >/dev/null 2>&1
}

ensure_docker() {
  step 'Docker Desktop'
  if docker_running; then
    printf '    Running.\n'
    return
  fi
  command -v docker >/dev/null 2>&1 || fail 'Docker Desktop is not installed: https://www.docker.com/products/docker-desktop/'
  printf '    Not running. Opening Docker Desktop ...\n'
  open -a Docker || fail 'Could not open Docker Desktop. Start it yourself and run this again.'
  for _ in {1..90}; do
    if docker_running; then
      printf '    Started.\n'
      return
    fi
    sleep 2
  done
  fail 'Docker Desktop did not start within 3 minutes. Start it yourself and run this again.'
}

ensure_repositories() {
  local repo
  for repo in "$portfolio_root" "$market_feed_root" "$accounts_root"; do
    [[ -d "$repo" ]] || fail "Missing ${repo}. Clone folio-portfolio-api, folio-market-feed-svc and folio-accounts-api next to folio-pro-ui."
  done
}

ensure_database() {
  step 'PostgreSQL (folio_pro on this Mac)'
  local env_file="${portfolio_root}/.env" password
  # start-local-db.sh checks the login with psql; give it the password the backends use.
  if [[ -z "${PGPASSWORD:-}" && -f "$env_file" ]]; then
    password="$(read_env_value "$env_file" POSTGRES_PASSWORD)"
    if [[ -n "$password" ]]; then
      export PGPASSWORD="$password"
    fi
  fi
  bash "${ui_root}/scripts/start-local-db.sh" --no-open
}

kubernetes_available() {
  kubectl config get-contexts "$K8S_CONTEXT" >/dev/null 2>&1
}

ensure_kubernetes() {
  step 'Docker Desktop Kubernetes'
  command -v kubectl >/dev/null 2>&1 || fail 'kubectl was not found. Docker Desktop installs it when Kubernetes is enabled.'
  kubernetes_available || fail 'Kubernetes is not enabled. In Docker Desktop: Settings > Kubernetes > Enable Kubernetes
(kubeadm or kind) > Apply & restart. Then run this again.'
  local current
  current="$(kubectl config current-context 2>/dev/null || true)"
  if [[ "$current" != "$K8S_CONTEXT" ]]; then
    printf '    Switching kubectl context from "%s" to "%s".\n' "${current:-none}" "$K8S_CONTEXT"
    kubectl config use-context "$K8S_CONTEXT" >/dev/null
  fi
  for _ in {1..90}; do
    if kubectl get nodes 2>/dev/null | grep -q ' Ready'; then
      printf '    Ready.\n'
      return
    fi
    sleep 2
  done
  fail 'Kubernetes did not become ready within 3 minutes. Check Docker Desktop > Settings > Kubernetes.'
}

ensure_k8s_secrets() {
  step 'Backend secrets for Kubernetes'
  local portfolio_secrets="${portfolio_root}/application-k8s.env"
  local portfolio_env="${portfolio_root}/.env"
  if [[ -s "$portfolio_secrets" ]]; then
    printf '    %s exists.\n' "$portfolio_secrets"
  elif [[ -f "$portfolio_env" ]]; then
    local db port user password
    db="$(read_env_value "$portfolio_env" POSTGRES_DB)"
    port="$(read_env_value "$portfolio_env" POSTGRES_HOST_PORT)"
    user="$(read_env_value "$portfolio_env" POSTGRES_USER)"
    password="$(read_env_value "$portfolio_env" POSTGRES_PASSWORD)"
    (
      umask 077
      printf 'POSTGRES_URL=jdbc:postgresql://host.docker.internal:%s/%s\nPOSTGRES_USER=%s\nPOSTGRES_PASSWORD=%s\n' \
        "${port:-5432}" "${db:-folio_pro}" "${user:-folio_pro}" "$password" >"$portfolio_secrets"
    )
    printf '    Created %s from %s (git-ignored).\n' "$portfolio_secrets" "$portfolio_env"
  else
    fail "Missing ${portfolio_secrets}. Create ${portfolio_env} from .env.example (set POSTGRES_PASSWORD) and run this
again, or write application-k8s.env yourself (POSTGRES_URL, POSTGRES_USER, POSTGRES_PASSWORD)."
  fi
  local market_feed_secrets="${market_feed_root}/application-secrets.yml"
  [[ -s "$market_feed_secrets" ]] || fail "Missing ${market_feed_secrets}: the database login and provider keys for
folio-market-feed-svc. Copy application-secrets.example.yml there and fill it in (see its docs/setup-and-run.md)."
  printf '    %s exists.\n' "$market_feed_secrets"
}

ensure_compose_env() {
  local env_file
  for env_file in "${portfolio_root}/.env" "${market_feed_root}/.env" "${accounts_root}/.env"; do
    [[ -f "$env_file" ]] || fail "Missing ${env_file}. Copy .env.example to .env in that repository and fill it in."
  done
}

compose() {
  docker compose --project-directory "$ui_root" -f "${ui_root}/compose.yaml" "$@"
}

compose_running() {
  [[ -n "$(compose ps --quiet --status running 2>/dev/null)" ]]
}

k8s_deployment_names() {
  local name
  for name in "${K8S_DEPLOYMENTS[@]}"; do
    printf 'deployment/%s\n' "$name"
  done
}

scale_k8s_to_zero() {
  if ! kubernetes_available || ! kubectl --context "$K8S_CONTEXT" get namespace "$K8S_NAMESPACE" >/dev/null 2>&1; then
    printf '    Nothing deployed.\n'
    return
  fi
  local deployment
  while read -r deployment; do
    if kubectl --context "$K8S_CONTEXT" get --namespace "$K8S_NAMESPACE" "$deployment" >/dev/null 2>&1; then
      kubectl --context "$K8S_CONTEXT" scale --namespace "$K8S_NAMESPACE" "$deployment" --replicas=0
    fi
  done < <(k8s_deployment_names; printf 'deployment/%s\n' "${LOGGING_DEPLOYMENTS[@]}")
}

wait_for_url() {
  local url="$1"
  for _ in {1..60}; do
    if curl --connect-timeout 2 --max-time 5 --fail --silent --output /dev/null "$url"; then
      return 0
    fi
    sleep 3
  done
  return 1
}

start_k8s() {
  ensure_repositories
  ensure_docker
  ensure_database
  ensure_kubernetes
  ensure_k8s_secrets
  if compose_running; then
    step 'Stopping the Docker Compose setup (only one setup may run the market-feed scheduler)'
    compose stop
  fi
  step 'Building and deploying (first run downloads dependencies and takes a few minutes)'
  bash "${ui_root}/scripts/deploy-local-k8s.sh"
  step 'Log viewer'
  # The apps are already running, so a log viewer problem does not fail the start.
  if bash "${ui_root}/scripts/deploy-local-logging.sh"; then
    printf '    Logs: %s\n' "$LOGS_URL"
  else
    printf '    The log viewer did not start. Retry with: bash scripts/deploy-local-logging.sh\n' >&2
  fi
  open_url "$K8S_URL"
}

start_docker() {
  ensure_repositories
  ensure_docker
  ensure_database
  ensure_compose_env
  if kubernetes_available; then
    step 'Scaling the Kubernetes setup to 0 (only one setup may run the market-feed scheduler)'
    scale_k8s_to_zero
  fi
  step 'Building and starting containers (first run downloads dependencies and takes a few minutes)'
  compose up --build -d
  step "Waiting for ${COMPOSE_URL}"
  if ! wait_for_url "${COMPOSE_URL}/api/v1/watchlists?market=USA" || ! wait_for_url "${COMPOSE_URL}/api/digest/health" \
     || ! wait_for_url "${COMPOSE_URL}/api/v1/registration/options"; then
    compose ps
    fail "The backends did not answer through ${COMPOSE_URL}. See: docker compose logs folio-pro-api news-scheduler folio-accounts-api"
  fi
  compose ps
  printf '\nFolio Pro is running in Docker Compose: %s\n' "$COMPOSE_URL"
  open_url "$COMPOSE_URL"
}

stop_k8s() {
  step 'Scaling the Kubernetes Deployments to 0'
  if ! docker_running; then
    printf '    Docker Desktop is not running; nothing to stop.\n'
    return
  fi
  scale_k8s_to_zero
  printf '\nStopped. Start again with "Start All (Kubernetes)" or: bash scripts/folio-pro.sh start k8s\n'
}

stop_docker() {
  step 'Stopping the Docker Compose containers'
  if ! docker_running; then
    printf '    Docker Desktop is not running; nothing to stop.\n'
    return
  fi
  compose stop
  printf '\nStopped. Start again from Docker Desktop (Containers > folio-pro > Start), with\n'
  printf '"Start All (Docker Compose)" or: bash scripts/folio-pro.sh start docker\n'
}

# Passes every line through, or with "errors" only WARN and ERROR lines with the lines that follow them (stack
# traces), nginx warnings and errors, and nginx requests answered with 4xx or 5xx.
filter_log() {
  if [[ "$filter" == all ]]; then
    cat
    return
  fi
  awk '
    /^[0-9][0-9][0-9][0-9][-\/]/ {
      show = ($0 ~ / (WARN|ERROR) / || $0 ~ /\[(warn|error|crit|alert|emerg)\]/)
      if (show) { print; fflush() }
      next
    }
    /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+ / {
      show = 0
      if ($0 ~ /" [45][0-9][0-9] /) { print; fflush() }
      next
    }
    show { print; fflush() }
  '
}

# Prefixes each line with the app it came from.
label_log() {
  awk -v app="$1" '{ print "[" app "] " $0; fflush() }'
}

logs_k8s() {
  kubernetes_available || fail 'Kubernetes is not enabled in Docker Desktop.'
  local deployment
  trap 'kill 0' INT TERM
  printf 'Following the logs of namespace %s (Ctrl+C to stop). Run this again after a redeploy.\n' "$K8S_NAMESPACE"
  while read -r deployment; do
    kubectl --context "$K8S_CONTEXT" logs --namespace "$K8S_NAMESPACE" "$deployment" --follow --since=1h 2>&1 |
      filter_log | label_log "${deployment#deployment/}" &
  done < <(k8s_deployment_names)
  wait
}

logs_docker() {
  docker_running || fail 'Docker Desktop is not running.'
  local service
  trap 'kill 0' INT TERM
  printf 'Following the Docker Compose logs (Ctrl+C to stop).\n'
  while read -r service; do
    compose logs --no-log-prefix --follow --since=1h "$service" 2>&1 | filter_log | label_log "$service" &
  done < <(compose config --services)
  wait
}

"${action}_${target}"
