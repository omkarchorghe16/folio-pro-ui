/**
 * Swagger (springdoc) pages of the backends, listed on the Admin page, each with two buttons:
 *
 * - **Dev Swagger**: the dev stack (Docker Desktop Kubernetes, http://localhost:8090, or the page's own origin when the app is
 *   served from it). Only the page's port is published there, so nginx serves folio-portfolio-api's `/swagger-ui.html` and, for
 *   the other two services, the static pages `public/api-docs/*.html` plus a prefixed route for their OpenAPI document
 *   (`docker/nginx.conf.template`).
 * - **Local Swagger**: the service running on its own port on this machine (`ng serve`, IDE or Docker Compose): 8081, 8082,
 *   8083, each `/swagger-ui.html` and `/v3/api-docs`.
 *
 * The OpenAPI document's server URL is generated from the request host, so "Try it out" reaches the right service in both.
 */
import { environment } from '../../../environments/environment';
import { AdminService } from './admin-actions';

export interface SwaggerLocation {
  swaggerUiUrl: string;
  openApiUrl: string;
}

export interface ApiDocsLink {
  service: AdminService;
  description: string;
  dev: SwaggerLocation;
  local: SwaggerLocation;
}

const dev = environment.devDocsBaseUrl;
const local = (port: number): SwaggerLocation => ({
  swaggerUiUrl: `http://localhost:${port}/swagger-ui.html`,
  openApiUrl: `http://localhost:${port}/v3/api-docs`,
});

export const API_DOCS: readonly ApiDocsLink[] = [
  {
    service: 'folio-portfolio-api',
    description: 'Watchlists, favorites, CSV import and export, column preferences and portfolios.',
    dev: { swaggerUiUrl: `${dev}/swagger-ui.html`, openApiUrl: `${dev}/v3/api-docs` },
    local: local(8081),
  },
  {
    service: 'folio-market-feed-svc',
    description: 'FMP (US) and Tapetide/Upstox (India) market data, symbol lists and news digests.',
    dev: { swaggerUiUrl: `${dev}/api-docs/market-feed.html`, openApiUrl: `${dev}/market-feed-docs/v3/api-docs` },
    local: local(8082),
  },
  {
    service: 'folio-accounts-api',
    description:
      'Registration, sign in and tokens, profiles and preferences, page access by role, admin accounts, sign-in activity and website details.',
    dev: { swaggerUiUrl: `${dev}/api-docs/accounts.html`, openApiUrl: `${dev}/accounts-docs/v3/api-docs` },
    local: local(8083),
  },
];
