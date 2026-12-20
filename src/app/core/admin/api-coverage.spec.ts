import { API_COVERAGE, ApiEndpoint, unusedEndpoints } from './api-coverage';

describe('API_COVERAGE', () => {
  it('covers the three backends', () => {
    expect(API_COVERAGE.map((entry) => entry.service)).toEqual(['folio-accounts-api', 'folio-portfolio-api', 'folio-market-feed-svc']);
  });

  it('lists each method and path once per backend', () => {
    for (const { endpoints } of API_COVERAGE) {
      const keys = endpoints.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('gives a reason for every endpoint the web app does not call, and none for the ones it does', () => {
    for (const { endpoints } of API_COVERAGE) {
      expect(unusedEndpoints(endpoints).length).toBeGreaterThan(0);
      for (const endpoint of endpoints) {
        expect(endpoint.note.length > 0).toBe(endpoint.calledFrom === null);
      }
    }
  });

  it('returns only endpoints without a caller', () => {
    const sample: ApiEndpoint[] = [
      { method: 'GET', path: '/a', summary: 'A', calledFrom: 'auth/a.service.ts', note: '' },
      { method: 'GET', path: '/b', summary: 'B', calledFrom: null, note: 'No screen' },
    ];
    expect(unusedEndpoints(sample).map((endpoint) => endpoint.path)).toEqual(['/b']);
  });
});
