/**
 * Links to the dev log viewer (Grafana dashboard "Folio Pro logs", k8s/logging/folio-logs-dashboard.json) for the Admin
 * page. The dashboard's variables are `app` (one app or all) and `search` (any text, such as an X-Request-ID); its panels
 * are 2 Errors, 3 Warnings and 4 All logs. Keep these in step with the dashboard JSON.
 */
import { environment } from '../../../environments/environment';

export const LOGS_DASHBOARD_URL = `${environment.logsBaseUrl}/d/folio-logs`;

/** The apps the dashboard can show, as named in the logs (`app` label). */
export const LOG_APPS = [
  { app: 'folio-pro-ui', description: 'This Angular app served by nginx: page loads and proxied API calls.' },
  { app: 'folio-pro-api', description: 'folio-portfolio-api (8081): watchlists, portfolios, favorites, ETF and crypto catalogs.' },
  {
    app: 'folio-market-feed-svc',
    description: 'folio-market-feed-svc (8082): market data, AI analyses, mutual fund sync, provider limits.',
  },
] as const;

export type LogApp = (typeof LOG_APPS)[number]['app'];

/** Which panel to open on its own; null for the whole dashboard. */
export type LogPanel = 'errors' | 'warnings' | 'all' | null;

const PANEL_IDS: Record<Exclude<LogPanel, null>, number> = { errors: 2, warnings: 3, all: 4 };

export interface LogLinkOptions {
  /** One app; all apps when left out. */
  app?: LogApp;
  panel?: LogPanel;
  /** Grafana time, such as now-24h; the last hour when left out. */
  from?: string;
  /** Text to search for in every panel, such as a request ID. */
  search?: string;
}

/** A link into the logs dashboard with the app, panel, time range and search already chosen. */
export function logsUrl(options: LogLinkOptions = {}): string {
  const params = new URLSearchParams();
  params.set('var-app', options.app ?? '$__all');
  params.set('from', options.from ?? 'now-1h');
  params.set('to', 'now');
  const search = options.search?.trim();
  if (search) {
    params.set('var-search', search);
  }
  if (options.panel) {
    // Grafana 11 and later address a panel as panel-<id>.
    params.set('viewPanel', `panel-${PANEL_IDS[options.panel]}`);
  }
  return `${LOGS_DASHBOARD_URL}?${params.toString()}`;
}

/** Terminal commands for the same logs, from scripts/folio-pro.sh. */
export const LOG_COMMANDS = [
  { label: 'Follow all logs (Kubernetes)', command: 'bash scripts/folio-pro.sh logs k8s' },
  { label: 'Warnings, errors and failed requests only (Kubernetes)', command: 'bash scripts/folio-pro.sh logs k8s errors' },
  { label: 'Follow all logs (Docker Compose)', command: 'bash scripts/folio-pro.sh logs docker' },
  { label: 'Errors only (Docker Compose)', command: 'bash scripts/folio-pro.sh logs docker errors' },
  { label: 'Redeploy the log viewer', command: 'bash scripts/deploy-local-logging.sh' },
] as const;
