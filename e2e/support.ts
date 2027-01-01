import { Page } from '@playwright/test';

/** One stubbed backend answer. A request matches when its URL matches and, if given, its method is the same. */
export interface Stub {
  url: RegExp;
  method?: string;
  body: unknown;
  status?: number;
}

/** The lists of the registration form, in the shape folio-accounts-api answers with. */
export const REGISTRATION_OPTIONS = {
  professions: [
    { id: 1, name: 'Software engineer' },
    { id: 2, name: 'Teacher or professor' },
  ],
  countries: [
    {
      code: 'US',
      name: 'United States',
      currencyCode: 'USD',
      states: [
        { code: 'CA', name: 'California' },
        { code: 'NY', name: 'New York' },
      ],
    },
    { code: 'GB', name: 'United Kingdom', currencyCode: 'GBP', states: [] },
  ],
  sectors: [
    {
      id: 1,
      name: 'Technology',
      industries: [
        { id: 11, name: 'Software' },
        { id: 12, name: 'Semiconductors' },
      ],
    },
    { id: 2, name: 'Healthcare', industries: [{ id: 21, name: 'Biotechnology' }] },
  ],
};

/** A sign in answer of folio-accounts-api. */
export const SIGN_IN_ANSWER = {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
  tokenType: 'Bearer',
  expiresInSeconds: 900,
  role: 'USER',
  accountId: 7,
};

/** A saved account, as the profile page reads it. */
export const PROFILE_ANSWER = {
  id: 7,
  firstName: 'Asha',
  lastName: 'Rao',
  email: 'asha@example.com',
  dateOfBirth: '1990-05-17',
  age: 36,
  hasRecoveryCode: true,
  mustChangePassword: false,
  countryCode: 'US',
  countryName: 'United States',
  currencyCode: 'USD',
  stateCode: 'CA',
  stateName: 'California',
  city: 'San Jose',
  address: null,
  profession: null,
  annualIncome: 120000,
  riskTolerance: 60,
  riskCapacity: null,
  retirementTargetAmount: null,
  retirementTargetYear: null,
  currentYearTarget: null,
  investmentFocus: [{ industryId: 1, industryName: 'Software', sectorName: 'Technology' }],
  createdAt: '2026-12-18T00:00:00Z',
};

/** Empty but correctly shaped answers for calls whose page reads fields from an object; every other call gets []. */
export const SHAPED_ANSWERS: Stub[] = [
  { url: /\/api\/ai\/providers$/, body: { providers: ['GEMINI', 'GROQ'], claude: { available: false, paid: true, model: null } } },
  {
    url: /\/api\/ai\/providers\/switches$/,
    body: [
      { provider: 'GEMINI', name: 'Gemini', paid: false, enabled: true, configured: true },
      { provider: 'GROQ', name: 'Groq', paid: false, enabled: true, configured: true },
      { provider: 'CLAUDE', name: 'Claude', paid: true, enabled: false, configured: true },
    ],
  },
  {
    url: /\/api\/ai\/providers\/usage$/,
    body: {
      dayStartedAt: '2026-01-05T08:00:00Z',
      resetsAt: '2026-01-06T08:00:00Z',
      providers: [{ provider: 'GEMINI', appRequests: 1, appLimit: 50, models: [{ model: 'gemini-3.6-flash', requests: 1, refused: 0 }] }],
    },
  },
  {
    url: /\/api\/ai\/providers\/claude$/,
    body: {
      enabled: false,
      configured: true,
      paid: true,
      model: 'claude-sonnet-5-5',
      models: [
        { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', note: 'Best quality for analyses' },
        { id: 'claude-haiku-5-5', label: 'Haiku 5.5', note: 'Faster and cheaper' },
      ],
    },
  },
  { url: /\/portfolio-entries\/\w+\/summary/, body: { userId: 1, country: 'US', currency: 'USD', totals: null, assets: [], history: [] } },
  { url: /\/portfolio-value-sources\/\w+/, body: { userId: 1, country: 'US', manualAssetTypes: [] } },
  { url: /\/api\/v1\/notes$/, body: [] },
  { url: /\/mutual-fund-purchases$/, body: [] },
  { url: /\/mutual-fund-sales$/, body: [] },
  { url: /\/mutual-fund-preferences/, body: { favoriteFunds: [], favoriteCategories: [], categoryOrder: [], fundOrders: {} } },
  { url: /\/api\/mutual-funds\/groups/, body: { groups: [], fundCount: 0, dataAsOf: null } },
  { url: /\/api\/mutual-funds\/funds(\?|$)/, body: { funds: [], page: 0, size: 0, total: 0 } },
  { url: /\/api\/market\/(us|india)$/, method: 'POST', body: { rows: [], refreshing: [] } },
  { url: /\/api\/market\/(us|india)\/(dates|history)$/, method: 'POST', body: { rows: [], refreshing: [] } },
  { url: /\/api\/market\/us\/etf-holdings$/, method: 'POST', body: { rows: [], refreshing: [] } },
  { url: /\/api\/etfs\/(us|india)\/splits\?/, body: { rows: [] } },
  { url: /\/api\/screener\/saved$/, method: 'POST', body: [] },
  { url: /\/api\/v1\/registration\/options$/, body: REGISTRATION_OPTIONS },
  {
    url: /\/api\/v1\/admin\/system\/ai/,
    body: {
      checkedAt: '2026-12-22T10:00:00Z',
      range: '24h',
      prometheusAvailable: true,
      totals: { requests: null, successRatio: null, medianSeconds: null, p95Seconds: null, fallbacks: null, modelFallbacks: null },
      providers: [],
      kinds: [],
    },
  },
  {
    url: /\/api\/v1\/admin\/alerts$/,
    body: { checkedAt: '2026-12-26T10:00:00Z', available: true, unread: 0, lastBackup: null, alerts: [] },
  },
  {
    url: /\/api\/jobs$/,
    body: [
      {
        job: 'DIGEST',
        title: 'News digest',
        schedule: 'Weekdays 09:00 (Chicago)',
        description: 'Sends the news.',
        enabled: false,
        lastRunAt: null,
        lastRunOk: null,
        lastManualRunAt: null,
        lastManualRunOk: null,
      },
    ],
  },
  { url: /\/api\/v1\/accounts\/me$/, body: PROFILE_ANSWER },
  { url: /\/api\/v1\/accounts\/me\/activity/, body: { activity: [], page: 0, size: 10, total: 0 } },
  {
    url: /\/api\/v1\/accounts\/me\/preferences$/,
    body: {
      defaultMarket: 'US',
      hideAmounts: false,
      dateFormat: 'DMY',
      numberFormat: 'AUTO',
      compactTables: false,
      aiProvider: 'GEMINI',
      theme: 'DARK',
    },
  },
  {
    url: /\/api\/v1\/site$/,
    body: {
      legalName: '',
      registration: '',
      phone: '',
      email: '',
      address: '',
      website: '',
      androidUrl: '',
      iosUrl: '',
      registrationOpen: true,
    },
  },
  { url: /\/api\/v1\/admin\/accounts(\?|$)/, body: { accounts: [], page: 0, size: 20, total: 0 } },
  { url: /\/api\/v1\/admin\/activity/, body: { activity: [], page: 0, size: 20, total: 0 } },
  { url: /\/api\/v1\/auth\/(login|admin\/login|refresh)$/, method: 'POST', body: SIGN_IN_ANSWER },
  {
    url: /\/api\/v1\/registration$/,
    method: 'POST',
    status: 201,
    body: { id: 7, firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com', recoveryCode: 'K7QD-M2XP-9TBH-4WVE' },
  },
];

/**
 * Answers every backend call (any host) so nothing needs a running service. A flow passes `stubs` for the data it
 * clicks through; they win over SHAPED_ANSWERS, and anything else gets [] for a read and {} for a change.
 */
export async function stubBackends(
  page: Page,
  stubs: Stub[] = [],
  options: { signedIn?: boolean; role?: 'USER' | 'ADMIN' } = {},
): Promise<void> {
  if (options.signedIn !== false) {
    // The screens need a signed-in person; this is the session the sign in page would have saved.
    const role = options.role ?? 'USER';
    await page.addInitScript(
      (signedInRole) =>
        sessionStorage.setItem(
          'folio-session',
          JSON.stringify({
            accessToken: 'test-access-token',
            refreshToken: 'test-refresh-token',
            role: signedInRole,
            accountId: 7,
            expiresAt: Date.now() + 3_600_000,
          }),
        ),
      role,
    );
  }
  // Grafana (the Admin > Metrics panels are iframes of it) is not running in these tests: it answers with an empty page.
  await page.route('http://localhost:3000/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Grafana</title>' }),
  );
  await page.route(/\/(api|v3|actuator)\//, (route) => {
    const request = route.request();
    const found = [...stubs, ...SHAPED_ANSWERS].find(
      (stub) => stub.url.test(request.url()) && (stub.method ? stub.method === request.method() : request.method() === 'GET'),
    );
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
