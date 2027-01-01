/**
 * Backend calls that the Admin page can trigger. To add one (a new scheduler trigger or any other controller
 * call), add an entry to ADMIN_ACTIONS; the page builds its cards from this list.
 *
 * URLs: folio-market-feed-svc (8082) calls use relative paths that the dev proxy forwards (add the path prefix to
 * proxy.conf.json and restart ng serve); folio-portfolio-api (8081) calls use environment.apiBaseUrl.
 */
import { environment } from '../../../environments/environment';
import { AdminCheck } from './admin-checks.service';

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
  /** The scheduled jobs of GET /api/jobs that this call runs; the card shows when they last ran. */
  jobs?: readonly string[];
  /** The name under which folio-accounts-api keeps the last run of a check; the card shows it. */
  check?: AdminCheck;
  /** If set, the app asks first, with this text, before the call is sent (for calls with side effects). */
  confirm?: string;
}

export const ADMIN_ACTIONS: readonly AdminAction[] = [
  {
    id: 'daily-digest',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'Daily news digest',
    description:
      'Collects the latest US and India market news, drops what was already sent, and sends one digest for each market to ' +
      'Slack, Telegram and WhatsApp. Channels that are not set up are skipped.',
    method: 'POST',
    url: '/api/digest/run',
    jobs: ['DIGEST'],
    schedule: 'Weekdays 09:00 America/Chicago (APP_SCHEDULE_CRON_EXPRESSION)',
    confirm: 'It sends the digest the same way the scheduled job does.',
  },
  {
    id: 'nse-symbol-sync',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'India symbol list sync',
    description:
      'Downloads the NSE lists (companies, small companies, ETFs, trusts) and the companies that are only on BSE. The stock search ' +
      'and "Add stocks" of the India watchlist use them, so a newly listed company is found after this ran. If the download ' +
      'fails, the previous lists are kept.',
    method: 'POST',
    url: '/api/india/nse/sync',
    jobs: ['INDIA_SYMBOLS'],
    schedule: 'Sundays 06:00 Asia/Kolkata (NSE_SCHEDULE_CRON_EXPRESSION)',
  },
  {
    id: 'nasdaq-symbol-sync',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'US symbol list sync',
    description:
      'Downloads the list of every US stock and ETF from Nasdaq Trader. The stock search and "Add stocks" of the US watchlist use ' +
      'it, so a newly listed company is found after this ran. If the download fails, the previous list is kept.',
    method: 'POST',
    url: '/api/us/nasdaq/sync',
    jobs: ['US_SYMBOLS'],
    schedule: 'Daily 06:00 America/New_York (NASDAQ_SCHEDULE_CRON_EXPRESSION)',
  },
  {
    id: 'mutual-fund-sync',
    group: 'Scheduled jobs',
    service: 'folio-market-feed-svc',
    name: 'Mutual fund sync (Groww)',
    description:
      "Copies every mutual fund from Groww into the database: the list with the latest prices, then each fund's holdings, " +
      'managers, costs and Regular plan. The Mutual Funds page and the value of the funds in your portfolio use it. It runs in ' +
      'the background for about an hour and skips funds read in the last 7 days; the last run appears here when it has finished. ' +
      'If Groww answers 429 it stops and refuses to start again until the pause ends; data saved so far is kept.',
    method: 'POST',
    url: '/api/mutual-funds/sync',
    jobs: ['MUTUAL_FUND_LIST', 'MUTUAL_FUND_DETAILS'],
    schedule: 'List daily 06:30, details Sundays 02:00 Asia/Kolkata (MUTUAL_FUNDS_LIST_CRON, MUTUAL_FUNDS_DETAILS_CRON)',
    confirm: 'It calls Groww about once a second for up to an hour.',
  },
  {
    id: 'mutual-fund-sync-status',
    group: 'Other actions',
    service: 'folio-market-feed-svc',
    name: 'Mutual fund sync status',
    description:
      'Asks whether a mutual fund sync is running, or paused because Groww answered 429, and how the latest one went. Use it to ' +
      'follow a sync that you started above. It does not start one.',
    method: 'GET',
    url: '/api/mutual-funds/sync',
    check: 'MUTUAL_FUND_SYNC_STATUS',
  },
  {
    id: 'news-scheduler-health',
    group: 'Other actions',
    service: 'folio-market-feed-svc',
    name: 'News scheduler health check',
    description:
      'Checks that folio-market-feed-svc answers. Prices, news, AI analyses and every scheduled job run in that service, so start ' +
      'here when those are missing.',
    method: 'GET',
    url: '/api/digest/health',
    check: 'NEWS_SERVICE_HEALTH',
  },
  {
    id: 'watchlist-service-check',
    group: 'Other actions',
    service: 'folio-portfolio-api',
    name: 'Watchlist service check',
    description:
      'Lists the India watchlists to check that folio-portfolio-api answers and can read the database. Watchlists, holdings, goals ' +
      'and notes come from that service.',
    method: 'GET',
    url: `${environment.apiBaseUrl}/api/v1/watchlists?market=India`,
    check: 'WATCHLIST_SERVICE',
  },
];
