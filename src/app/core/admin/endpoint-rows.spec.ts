import { API_COVERAGE } from './api-coverage';
import { ENDPOINT_CATALOG } from './endpoint-catalog';
import { ENDPOINT_DECISIONS_KEY, endpointKey, endpointRows, readDecisions, useOf, writeDecisions } from './endpoint-rows';
import { IOS_ENDPOINT_USAGE } from './ios-endpoint-usage';

describe('endpointRows', () => {
  it('lists every endpoint of the three backends once, as the web coverage list does', () => {
    const rows = endpointRows();
    const keys = rows.map(endpointKey);
    expect(new Set(keys).size).toBe(keys.length);
    const coverage = API_COVERAGE.flatMap((entry) =>
      entry.endpoints.map((endpoint) => endpointKey({ service: entry.service, ...endpoint })),
    );
    expect([...keys].sort()).toEqual([...coverage].sort());
    expect(ENDPOINT_CATALOG.length).toBe(rows.length);
  });

  it('names a real endpoint for every iOS caller', () => {
    const known = new Set(ENDPOINT_CATALOG.map((detail) => `${detail.method} ${detail.path}`));
    for (const [method, path] of IOS_ENDPOINT_USAGE) {
      expect(known.has(`${method} ${path}`), `${method} ${path}`).toBe(true);
    }
    const own = IOS_ENDPOINT_USAGE.map(([method, path]) => `${method} ${path}`);
    expect(new Set(own).size).toBe(own.length);
  });

  it('says who calls an endpoint', () => {
    expect(useOf('a.service.ts', 'A.swift')).toBe('both');
    expect(useOf('a.service.ts', null)).toBe('web');
    expect(useOf(null, 'A.swift')).toBe('ios');
    expect(useOf(null, null)).toBe('none');
    const login = endpointRows().find((row) => row.path === '/api/v1/auth/login');
    expect(login?.use).toBe('both');
  });
});

describe('endpoint decisions', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the marks and drops anything unreadable', () => {
    writeDecisions({ 'a GET /x': 'keep', 'a GET /y': 'delete' });
    expect(readDecisions()).toEqual({ 'a GET /x': 'keep', 'a GET /y': 'delete' });
    localStorage.setItem(ENDPOINT_DECISIONS_KEY, '{"a GET /x":"maybe","b":"keep"}');
    expect(readDecisions()).toEqual({ b: 'keep' });
    localStorage.setItem(ENDPOINT_DECISIONS_KEY, 'not json');
    expect(readDecisions()).toEqual({});
  });
});
