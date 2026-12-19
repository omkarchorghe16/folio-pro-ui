import { environment } from '../../../environments/environment';

/** The one place that knows where folio-accounts-api is. */
export function accountsUrl(path: string): string {
  return `${environment.accountsBaseUrl}${path}`;
}

/** Paths that need the access token. Sign in, refresh and registration are open. */
export function needsAccessToken(url: string): boolean {
  return /\/api\/v1\/(accounts|admin)\//.test(url) && url.startsWith(environment.accountsBaseUrl);
}
