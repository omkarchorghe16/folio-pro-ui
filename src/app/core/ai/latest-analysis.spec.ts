import { latestAnalysis } from './latest-analysis';

describe('latestAnalysis', () => {
  it('takes the one being written, else the newest saved one', () => {
    const old = { generatedAt: '2026-12-01T10:00:00Z' };
    const fresh = { generatedAt: '2026-12-02T10:00:00Z' };
    const draft = { generatedAt: null };

    expect(latestAnalysis([old, fresh])).toBe(fresh);
    expect(latestAnalysis([fresh, draft])).toBe(draft);
    expect(latestAnalysis([])).toBeUndefined();
    expect(latestAnalysis(undefined)).toBeUndefined();
  });
});
