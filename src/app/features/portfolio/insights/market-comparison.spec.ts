import { StockHistory } from '../../../core/market/stock-history.service';
import { compareWithMarket } from './market-comparison';

const TODAY = new Date(2026, 11, 31);

function history(symbol: string, closes: [string, number][]): [string, StockHistory] {
  return [symbol, { symbol, closes: closes.map(([date, close]) => ({ date, close })) }];
}

describe('compareWithMarket', () => {
  // Three months before is 30 September; the last week that had ended by then is listed under 21 September.
  const index = history('INDEX', [
    ['2026-09-14', 50],
    ['2026-09-21', 100],
    ['2026-09-28', 104],
    ['2026-12-31', 110],
  ]);

  it('weighs the holdings by the shares held today and ranks them against the index', () => {
    const histories = new Map([
      index,
      history('BIG', [
        ['2026-09-21', 10],
        ['2026-09-28', 11],
        ['2026-12-31', 12],
      ]),
      history('SMALL', [
        ['2026-09-21', 10],
        ['2026-12-31', 9],
      ]),
    ]);
    const result = compareWithMarket(
      [
        { symbol: 'SMALL', quantity: 10 },
        { symbol: 'BIG', quantity: 30 },
      ],
      histories,
      3,
      TODAY,
    );
    expect(result?.points.map(({ date }) => date)).toEqual(['2026-09-21', '2026-09-28', '2026-12-31']);
    // 400 became 360 + 90 = 450; SMALL keeps its last price in the week it has none.
    expect(result?.points.map(({ holdings }) => Number(holdings.toFixed(2)))).toEqual([0, 7.5, 12.5]);
    expect(result?.index).toBeCloseTo(10);
    expect(result?.returns.map(({ symbol, percent, ahead }) => [symbol, Math.round(percent), Math.round(ahead)])).toEqual([
      ['BIG', 20, 10],
      ['SMALL', -10, -20],
    ]);
  });

  it('leaves out what has no price at the start', () => {
    const histories = new Map([index, history('OLD', [['2026-09-21', 5]]), history('NEW', [['2026-11-02', 5]])]);
    const held = ['OLD', 'NEW', 'NONE'].map((symbol) => ({ symbol, quantity: 1 }));
    expect(compareWithMarket(held, histories, 3, TODAY)?.leftOut).toEqual(['NEW', 'NONE']);
  });

  it('says nothing without the index or any holding', () => {
    expect(compareWithMarket([{ symbol: 'A', quantity: 1 }], new Map(), 12, TODAY)).toBeNull();
    expect(compareWithMarket([{ symbol: 'A', quantity: 1 }], new Map([index]), 12, TODAY)).toBeNull();
  });
});
