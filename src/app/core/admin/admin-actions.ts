/**
 * Backend calls that the Admin page can trigger. To add one (a new scheduler trigger or any other controller
 * call), add an entry to ADMIN_ACTIONS; the page builds its cards from this list.
 *
 * URLs: folio-market-feed-svc (8082) calls use relative paths that the dev proxy forwards (add the path prefix to
 * proxy.conf.json and restart ng serve); folio-portfolio-api (8081) calls use environment.apiBaseUrl.
 */
import { environment } from '../../../environments/environment';

export type AdminActionGroup = 'Scheduled jobs' | 'Other actions';
export type AdminService = 'folio-market-feed-svc' | 'folio-portfolio-api' | 'folio-accounts-api';

export interface AdminAction {
  id: string;
  group: AdminActionGroup;
  service: AdminService;
  name: string;
  description: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  /** When the job runs on its own (application.yml default; an env var can override it). */
  schedule?: string;
  /** If set, the user must confirm this text before the call is sent (for calls with side effects). */
  confirm?: string;
}

export const ADMIN_ACTIONS: readonly AdminAction[] = [
  {
    id: 'daily-digest',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'Daily news digest',
    description: 'Builds the daily stock news digest and sends it out, the same as the scheduled run.',
    method: 'POST',
    url: '/api/digest/run',
    schedule: 'Weekdays 09:00 America/Chicago (APP_SCHEDULE_CRON_EXPRESSION)',
    confirm: 'Run the daily digest now? It sends the digest the same way the scheduled job does.',
  },
  {
    id: 'nse-symbol-sync',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'India symbol list sync',
    description:
      'Downloads the NSE lists (companies, small companies, ETFs, trusts) and the companies only on BSE, used by the India ' +
      '"Add stocks" search. If the download fails, the previous lists are kept.',
    method: 'POST',
    url: '/api/india/nse/sync',
    schedule: 'Sundays 06:00 Asia/Kolkata (NSE_SCHEDULE_CRON_EXPRESSION)',
  },
  {
    id: 'nasdaq-symbol-sync',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'US symbol list sync',
    description:
      'Downloads Nasdaq Trader\'s US stock and ETF lists used by the US "Add stocks" search. ' +
      'If the download fails, the previous lists are kept.',
    method: 'POST',
    url: '/api/us/nasdaq/sync',
    schedule: 'Daily 06:00 America/New_York (NASDAQ_SCHEDULE_CRON_EXPRESSION)',
  },
  {
    id: 'mutual-fund-sync',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'Mutual fund sync (Groww)',
    description:
      "Copies every mutual fund from Groww into the database: the list, then each fund's details and its " +
      'Regular plan (about an hour; funds fetched in the last 7 days are skipped). Runs in the background; the ' +
      'Mutual Funds page shows its progress. If Groww answers 429 it stops at once and refuses to start again until ' +
      'the pause ends (answer 429 here); data saved so far is kept.',
    method: 'POST',
    url: '/api/mutual-funds/sync',
    schedule: 'List daily 06:30, details Sundays 02:00 Asia/Kolkata (MUTUAL_FUNDS_LIST_CRON, MUTUAL_FUNDS_DETAILS_CRON)',
    confirm: 'Start a mutual fund sync from Groww now? It calls Groww about once a second for up to an hour.',
  },
  {
    id: 'mutual-fund-sync-status',
    group: 'Other actions',
    service: 'folio-market-feed-svc',
    name: 'Mutual fund sync status',
    description: 'Whether a mutual fund sync is running or paused by a Groww 429, and how the latest run went.',
    method: 'GET',
    url: '/api/mutual-funds/sync',
  },
  {
    id: 'news-scheduler-health',
    group: 'Other actions',
    service: 'folio-market-feed-svc',
    name: 'News scheduler health check',
    description: 'Checks that folio-market-feed-svc is up and reachable through the dev proxy.',
    method: 'GET',
    url: '/api/digest/health',
  },
  {
    id: 'watchlist-service-check',
    group: 'Other actions',
    service: 'folio-portfolio-api',
    name: 'Watchlist service check',
    description: 'Lists the India watchlists to confirm folio-portfolio-api is up and its database is reachable.',
    method: 'GET',
    url: `${environment.apiBaseUrl}/api/v1/watchlists?market=India`,
  },
];
