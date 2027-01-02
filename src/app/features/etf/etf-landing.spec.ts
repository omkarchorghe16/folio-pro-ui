import { SavedPrice } from '../../core/market/saved-prices.service';
import { moversOf } from './etf-landing';

const price = (symbol: string, changePercentage: number | undefined, priceDate = '2027-01-01'): SavedPrice => ({
  symbol,
  price: 10,
  changePercentage,
  priceDate,
});

describe('moversOf', () => {
  it('compares only the prices of the day most of them are of', () => {
    const { day, risers, fallers } = moversOf([
      price('A', 1),
      price('B', 3),
      price('C', -2),
      price('D', 0),
      price('E', undefined),
      price('OTHER', 50, '2027-01-02'),
    ]);

    expect(day).toBe('2027-01-01');
    expect(risers.map(({ symbol }) => symbol)).toEqual(['B', 'A']);
    expect(fallers.map(({ symbol }) => symbol)).toEqual(['C']);
  });

  it('takes the newer of two equally common days, and at most five', () => {
    const newer = Array.from({ length: 7 }, (_, index) => price(`N${index}`, index + 1, '2027-01-02'));
    const older = Array.from({ length: 7 }, (_, index) => price(`O${index}`, index + 1, '2026-12-28'));

    const { day, risers } = moversOf([...older, ...newer]);

    expect(day).toBe('2027-01-02');
    expect(risers.map(({ symbol }) => symbol)).toEqual(['N6', 'N5', 'N4', 'N3', 'N2']);
  });

  it('has nothing to show without prices', () => {
    expect(moversOf([])).toEqual({ day: null, risers: [], fallers: [] });
  });
});
