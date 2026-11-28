export const environment = {
  apiBaseUrl: 'http://localhost:8081',
  // Most folio-market-feed-svc data calls go through the dev proxy (relative /api/... paths). SectorsService calls
  // /api/sectors and /api/stocks on this host directly (CORS).
  marketFeedBaseUrl: 'http://localhost:8082',
  // Links that must open on folio-market-feed-svc itself, such as its Swagger UI.
  marketFeedDocsBaseUrl: 'http://localhost:8082',
  // There is no login yet; every request acts as this user (matches the backend's userId default of 1).
  currentUserId: 1,
};
