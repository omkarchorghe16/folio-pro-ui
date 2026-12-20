import { changeArrow, changeTone } from './change-tone';

describe('changeTone', () => {
  it('is up above zero, down below zero and neutral for zero, missing or not-a-number', () => {
    expect(changeTone(0.01)).toBe('up');
    expect(changeTone(-3)).toBe('down');
    expect(changeTone(0)).toBe('neutral');
    expect(changeTone(null)).toBe('neutral');
    expect(changeTone(undefined)).toBe('neutral');
    expect(changeTone(NaN)).toBe('neutral');
  });

  it('gives the arrow that goes with the tone', () => {
    expect(changeArrow(2)).toBe('▲');
    expect(changeArrow(-2)).toBe('▼');
    expect(changeArrow(0)).toBe('');
    expect(changeArrow(null)).toBe('');
  });
});
