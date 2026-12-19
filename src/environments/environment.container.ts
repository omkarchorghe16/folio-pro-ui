/**
 * Environment for the Docker image (`ng build --configuration production,container`), used by Docker Compose and
 * Kubernetes. The image's nginx serves the app and forwards /api/v1/auth, registration, accounts and admin to
 * folio-accounts-api, every other /api/v1 path (and folio-portfolio-api's Swagger UI) to folio-portfolio-api and every
 * other /api path to folio-market-feed-svc, so all data calls use the page's origin.
 */
export const environment = {
  apiBaseUrl: '',
  // folio-accounts-api paths (/api/v1/auth, registration, accounts, admin) also go through nginx.
  accountsBaseUrl: '',
  // SectorsService (/api/sectors, /api/stocks) also goes through nginx.
  marketFeedBaseUrl: '',
  // Only for the folio-market-feed-svc Swagger link on the Admin page. Compose publishes the service on this port;
  // on Kubernetes it needs `kubectl port-forward -n dev service/folio-market-feed-svc 8082:80`.
  marketFeedDocsBaseUrl: 'http://localhost:8082',
  // The dev log viewer (Grafana, deployed by scripts/deploy-local-logging.sh or `folio-pro.sh start k8s`), linked
  // from the Admin page. It runs on Docker Desktop Kubernetes for every setup.
  logsBaseUrl: 'http://localhost:3000',
  // There is no login yet; every request acts as this user (matches the backend's userId default of 1).
  currentUserId: 1,
};
