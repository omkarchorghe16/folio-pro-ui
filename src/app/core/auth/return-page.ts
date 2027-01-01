/**
 * The page a person was on when the session ended, so that signing in again opens it. Kept in this tab only
 * (sessionStorage) with the account that was signed in: another person who signs in here gets their own start page.
 */
const PAGE_KEY = 'folio-return-page';
const ACCOUNT_KEY = 'folio-last-account';

interface ReturnPage {
  url: string;
  /** Null when nobody was signed in before, such as for a link opened in a new window: anyone may open it then. */
  accountId: string | null;
}

/** Notes who is signed in, for a session that ends later. */
export function rememberAccount(accountId: number | null): void {
  sessionStorage.setItem(ACCOUNT_KEY, String(accountId));
}

/** Keeps an address of the app; Sign in and the address without a page are none to come back to. */
export function rememberPage(url: string | undefined): void {
  if (url && /^\/(?!\/|login\b|set-password\b).+/.test(url)) {
    const page: ReturnPage = { url, accountId: sessionStorage.getItem(ACCOUNT_KEY) };
    sessionStorage.setItem(PAGE_KEY, JSON.stringify(page));
  }
}

/** The page to open after this account signed in, or null. It is given once. */
export function takeReturnPage(accountId: number | null): string | null {
  const stored = sessionStorage.getItem(PAGE_KEY);
  sessionStorage.removeItem(PAGE_KEY);
  try {
    const page = JSON.parse(stored ?? 'null') as ReturnPage | null;
    return page && (page.accountId === null || page.accountId === String(accountId)) ? page.url : null;
  } catch {
    return null;
  }
}

/** After Sign out the next sign in begins at the start page. */
export function forgetReturnPage(): void {
  sessionStorage.removeItem(PAGE_KEY);
  sessionStorage.removeItem(ACCOUNT_KEY);
}
