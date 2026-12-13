import { LOGS_DASHBOARD_URL, logsUrl } from './log-links';

describe('logsUrl', () => {
  const paramsOf = (url: string) => new URL(url).searchParams;

  it('opens the whole dashboard for all apps over the last hour', () => {
    const url = logsUrl();
    expect(url.startsWith(`${LOGS_DASHBOARD_URL}?`)).toBe(true);
    expect(paramsOf(url).get('var-app')).toBe('$__all');
    expect(paramsOf(url).get('from')).toBe('now-1h');
    expect(paramsOf(url).has('viewPanel')).toBe(false);
  });

  it('opens one panel of one app, with a time range and a search', () => {
    const params = paramsOf(logsUrl({ app: 'folio-market-feed-svc', panel: 'errors', from: 'now-24h', search: ' abc-123 ' }));
    expect(params.get('var-app')).toBe('folio-market-feed-svc');
    expect(params.get('viewPanel')).toBe('panel-2');
    expect(params.get('from')).toBe('now-24h');
    expect(params.get('var-search')).toBe('abc-123');
    expect(paramsOf(logsUrl({ panel: 'all' })).get('viewPanel')).toBe('panel-4');
    expect(paramsOf(logsUrl({ search: '  ' })).has('var-search')).toBe(false);
  });
});
