/**
 * Environment for the Docker image (`ng build --configuration production,container`), used by Docker Compose and
 * Kubernetes. The image's nginx serves the app and forwards /api/v1 (and folio-portfolio-api's Swagger UI) to
 * folio-portfolio-api and every other /api path to folio-market-feed-svc, so all data calls use the page's origin.
 */
export const environment = {
  apiBaseUrl: '',
  // SectorsService (/api/sectors, /api/stocks) also goes through nginx.
  marketFeedBaseUrl: '',
  // Only for the folio-market-feed-svc Swagger link on the Admin page. Compose publishes the service on this port;
  // on Kubernetes it needs `kubectl port-forward -n dev service/folio-market-feed-svc 8082:80`.
  marketFeedDocsBaseUrl: 'http://localhost:8082',
  // There is no login yet; every request acts as this user (matches the backend's userId default of 1).
  currentUserId: 1,
};
