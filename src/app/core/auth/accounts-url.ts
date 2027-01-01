import { environment } from '../../../environments/environment';

/** The one place that knows where folio-accounts-api is. */
export function accountsUrl(path: string): string {
  return `${environment.accountsBaseUrl}${path}`;
}

/**
 * Calls that carry the access token: every call of the three services except the open ones (sign in, refresh, logout,
 * registration, the public website details). That is every versioned call of folio-accounts-api and folio-portfolio-api, and
 * every `/api/...` call of the market data service, which checks the token on all of them (the admin calls also need the ADMIN
 * role). Only `GET /api/digest/health`, which the deploy scripts read, is open there.
 */
export function needsAccessToken(url: string): boolean {
  if (/\/api\/digest\/health\/?(\?.*)?$/.test(url)) {
    return false;
  }
  if (/^\/api\/(?!v1\/)/.test(url)) {
    return true;
  }
  const isOurService = url.startsWith(environment.accountsBaseUrl) || url.startsWith(environment.apiBaseUrl);
  return isOurService && /\/api\/v1\//.test(url) && !/\/api\/v1\/(auth\/|registration(\/|$)|site$)/.test(url);
}
