import { AnalysisWindow, AnalysisWindows } from './analysis-windows.service';

const window = (id: string): AnalysisWindow => ({
  kind: 'etf-type',
  market: 'US',
  name: id,
  symbols: [],
  id,
  title: id,
  about: 'ETF type',
});

describe('AnalysisWindows', () => {
  it('keeps one window per analysis, minimized until it is brought back', () => {
    const windows = new AnalysisWindows();
    windows.minimize(window('a'));
    windows.minimize(window('a'));
    windows.minimize(window('b'));
    expect(windows.windows().map((each) => each.id)).toEqual(['a', 'b']);
    expect(windows.openId()).toBeNull();

    windows.restore('a');
    expect(windows.openId()).toBe('a');
    windows.close('b');
    expect(windows.openId()).toBe('a');
    windows.close('a');
    expect(windows.openId()).toBeNull();
    expect(windows.windows()).toEqual([]);
  });

  it('forgets everything on clear', () => {
    const windows = new AnalysisWindows();
    windows.minimize(window('a'));
    windows.restore('a');
    windows.hide();
    expect(windows.openId()).toBeNull();

    windows.clear();
    expect(windows.windows()).toEqual([]);
  });
});
