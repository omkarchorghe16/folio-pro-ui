import { describe, expect, it } from 'vitest';
import { toneOfTitle, toneOfWord } from './analysis-tone';

describe('analysis tone', () => {
  it('colours a cell only when the rating word is all it holds', () => {
    expect(toneOfWord(' POSITIVE ')).toBe('good');
    expect(toneOfWord('Headwind')).toBe('bad');
    expect(toneOfWord('average')).toBe('mid');
    expect(toneOfWord('Strong demand in India')).toBeNull();
    expect(toneOfWord('HIGH')).toBeNull();
  });

  it('colours a part named after one side, not one that names both', () => {
    expect(toneOfTitle('Key strengths')).toBe('good');
    expect(toneOfTitle('Weaknesses')).toBe('bad');
    expect(toneOfTitle('Strengths and weaknesses')).toBeNull();
    expect(toneOfTitle('Raw materials')).toBeNull();
  });
});
