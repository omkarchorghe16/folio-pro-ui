import { Page } from '@playwright/test';

/** One stubbed backend answer. A request matches when its URL matches and, if given, its method is the same. */
export interface Stub {
  url: RegExp;
  method?: string;
  body: unknown;
  status?: number;
}

/** Empty but correctly shaped answers for calls whose page reads fields from an object; every other call gets []. */
export const SHAPED_ANSWERS: Stub[] = [
  { url: /\/portfolio-entries\/\w+\/summary/, body: { userId: 1, country: 'US', currency: 'USD', totals: null, assets: [], history: [] } },
  { url: /\/portfolio-value-sources\/\w+/, body: { userId: 1, country: 'US', manualAssetTypes: [] } },
  { url: /\/mutual-fund-preferences/, body: { favoriteFunds: [], favoriteCategories: [], categoryOrder: [], fundOrders: {} } },
  { url: /\/api\/mutual-funds\/groups/, body: { groups: [], fundCount: 0, dataAsOf: null } },
  { url: /\/api\/mutual-funds\/funds(\?|$)/, body: { funds: [], page: 0, size: 0, total: 0 } },
  { url: /\/api\/market\/(us|india)$/, method: 'POST', body: { rows: [], refreshing: [] } },
  { url: /\/api\/screener\/saved$/, method: 'POST', body: [] },
];

/**
 * Answers every backend call (any host) so nothing needs a running service. A flow passes `stubs` for the data it
 * clicks through; they win over SHAPED_ANSWERS, and anything else gets [] for a read and {} for a change.
 */
export async function stubBackends(page: Page, stubs: Stub[] = []): Promise<void> {
  await page.route(/\/(api|v3|actuator)\//, (route) => {
    const request = route.request();
    const found = [...stubs, ...SHAPED_ANSWERS].find((stub) =>
      stub.url.test(request.url()) && (stub.method ? stub.method === request.method() : request.method() === 'GET'));
    return route.fulfill({
      status: found?.status ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(found ? found.body : request.method() === 'GET' ? [] : {}),
    });
  });
}

/** Script errors and Angular's logged errors (it reports template and subscriber errors with console.error). */
export function collectScriptErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`${page.url()}: ${message.text().split('\n')[0]}`);
    }
  });
  return errors;
}
