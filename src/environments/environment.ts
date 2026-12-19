export const environment = {
  apiBaseUrl: 'http://localhost:8081',
  // folio-accounts-api: registration, sign in and the admin lists (CORS allows http://localhost:4200).
  accountsBaseUrl: 'http://localhost:8083',
  // Most folio-market-feed-svc data calls go through the dev proxy (relative /api/... paths). SectorsService calls
  // /api/sectors and /api/stocks on this host directly (CORS).
  marketFeedBaseUrl: 'http://localhost:8082',
  // Links that must open on folio-market-feed-svc itself, such as its Swagger UI.
  marketFeedDocsBaseUrl: 'http://localhost:8082',
  // The dev log viewer (Grafana, deployed by scripts/deploy-local-logging.sh or `folio-pro.sh start k8s`), linked
  // from the Admin page. It runs on Docker Desktop Kubernetes for every setup.
  logsBaseUrl: 'http://localhost:3000',
  // There is no login yet; every request acts as this user (matches the backend's userId default of 1).
  currentUserId: 1,
};
