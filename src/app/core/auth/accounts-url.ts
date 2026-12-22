import { environment } from '../../../environments/environment';

/** The one place that knows where folio-accounts-api is. */
export function accountsUrl(path: string): string {
  return `${environment.accountsBaseUrl}${path}`;
}

/**
 * Calls that carry the access token: every versioned call of folio-accounts-api (except sign in, refresh, logout and
 * registration and the public website details, which are open) and of folio-portfolio-api, which only answers for the person in the token. The market
 * data service (paths under /api, not /api/v1) gets none, except the admin calls: adding a sector or an industry, removing a sector,
 * the AI prompts and the job starts. Only an admin may make them, so they carry the token for the service to check.
 */
export function needsAccessToken(url: string, method = 'GET'): boolean {
  if (method === 'POST' && /\/api\/research\/sectors(\/\d+\/industries)?\/?(\?.*)?$/.test(url)) {
    return true;
  }
  if (method === 'DELETE' && /\/api\/research\/sectors\/\d+\/?(\?.*)?$/.test(url)) {
    return true;
  }
  if (/\/api\/prompts(\/[^/?]+)?\/?(\?.*)?$/.test(url)) {
    return true;
  }
  if (method === 'POST' && /\/api\/(digest\/run|india\/nse\/sync|us\/nasdaq\/sync|mutual-funds\/sync)\/?(\?.*)?$/.test(url)) {
    return true;
  }
  const isOurService = url.startsWith(environment.accountsBaseUrl) || url.startsWith(environment.apiBaseUrl);
  return isOurService && /\/api\/v1\//.test(url) && !/\/api\/v1\/(auth\/|registration\/|site$)/.test(url);
}
