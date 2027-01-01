import { describe, expect, it } from 'vitest';
import { leadAndRest, numberOf, shareOf, splitFigure, toPoint } from './figure-text';

describe('splitFigure', () => {
  it.each([
    ['INR 7,850 Cr', 'INR 7,850', 'Cr'],
    ['23.2%', '23.2%', ''],
    ['$3.1T in 2026', '$3.1T', 'in 2026'],
    ['6M+ Retail Outlets', '6M+', 'Retail Outlets'],
  ])('draws the number of "%s" large and the rest small', (text, lead, rest) => {
    expect(splitFigure(text)).toEqual({ lead, rest, isFigure: true });
  });

  it.each(['2026-12-08', '10-12%', '0.15% to 0.55%', '60:40', 'Every 210,000 blocks', ''])('keeps "%s" whole', (text) => {
    expect(splitFigure(text)).toEqual({ lead: text, rest: '', isFigure: false });
  });
});

describe('shareOf', () => {
  it('gives a bar only to a part of a whole', () => {
    expect(shareOf('Operating margin', '21.8%')).toBe(21.8);
    expect(shareOf('Revenue growth', '21.8%')).toBeNull();
    expect(shareOf('Payout', '140%')).toBeNull();
  });
});

describe('numberOf', () => {
  it('reads the figure and nothing that starts with a word', () => {
    expect(numberOf('₹1,200 Cr')).toBe(1200);
    expect(numberOf('−4.5%')).toBe(-4.5);
    expect(numberOf('Loss-making')).toBeNull();
    expect(numberOf(null)).toBeNull();
  });
});

describe('leadAndRest', () => {
  it('puts the first sentence first and loses no text', () => {
    const text = 'Acme Inc. makes pumps. It sells them abroad. Margins rise. Debt is low.';
    const { lead, rest } = leadAndRest(text);

    expect(lead).toBe('Acme Inc. makes pumps.');
    expect([lead, ...rest].join(' ')).toBe(text);
  });
});

describe('toPoint', () => {
  it('takes a short start before a colon as the title', () => {
    expect(toPoint('Debt: it has none')).toEqual({ title: 'Debt', detail: 'it has none' });
    expect(toPoint('It has no debt')).toEqual({ title: 'It has no debt' });
  });
});
