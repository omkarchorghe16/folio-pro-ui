const STORAGE_KEY = 'folio-session';

/**
 * The signed-in person's account id, which is the user ID of the data services (folio-portfolio-api). Read at the moment
 * of each call, so a different person signing in without a reload gets their own data. 0 when nobody is signed in: the
 * service refuses it, since every page is behind the sign in guard.
 */
export function currentUserId(): number {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as { accountId?: unknown } | null;
    return typeof stored?.accountId === 'number' && stored.accountId > 0 ? stored.accountId : 0;
  } catch {
    return 0;
  }
}
