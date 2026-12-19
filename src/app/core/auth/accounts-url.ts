import { environment } from '../../../environments/environment';

/** The one place that knows where folio-accounts-api is. */
export function accountsUrl(path: string): string {
  return `${environment.accountsBaseUrl}${path}`;
}

/**
 * Calls that carry the access token: every versioned call of folio-accounts-api (except sign in, refresh, logout and
 * registration and the public website details, which are open) and of folio-portfolio-api, which only answers for the person in the token. The market
 * data service (paths under /api, not /api/v1) gets none.
 */
export function needsAccessToken(url: string): boolean {
  const isOurService = url.startsWith(environment.accountsBaseUrl) || url.startsWith(environment.apiBaseUrl);
  return isOurService && /\/api\/v1\//.test(url) && !/\/api\/v1\/(auth\/|registration\/|site$)/.test(url);
}
