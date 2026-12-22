import { count, kindName, percent, providerName, ratioTone, seconds } from './ai-usage-format';

describe('ai-usage-format', () => {
  it('writes a time in the unit that reads best, and an em dash when there is none', () => {
    expect(seconds(0.42)).toBe('0.4 s');
    expect(seconds(12.4)).toBe('12 s');
    expect(seconds(95)).toBe('1 min 35 s');
    expect(seconds(3720)).toBe('1 h 02 min');
    expect(seconds(null)).toBe('—');
    expect(seconds(NaN)).toBe('—');
  });

  it('writes shares, counts and names', () => {
    expect(percent(0.953)).toBe('95.3%');
    expect(percent(undefined)).toBe('—');
    expect(count(19.97)).toBe('20');
    expect(count(12345.2)).toBe('12,345');
    expect(count(null)).toBe('—');
    expect(kindName('etf_type')).toBe('Etf type');
    expect(providerName('GEMINI')).toBe('Gemini');
  });

  it('judges a share that gave an answer: 95% good, 80% warning, below bad, none without data', () => {
    expect([ratioTone(1), ratioTone(0.95), ratioTone(0.85), ratioTone(0.5), ratioTone(null)]).toEqual([
      'good',
      'good',
      'warn',
      'bad',
      'none',
    ]);
  });
});
