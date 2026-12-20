import { IndiaIpoDetail, IpoListing } from '../../core/ipo/ipo.models';
import {
  changeFrom,
  daysFromToday,
  describeTiming,
  filterIpos,
  formatOfferSize,
  formatPriceRange,
  ipoErrorMessage,
  formatDay,
  minimumInvestment,
  orderIpos,
  parseDay,
  sortIpos,
} from './ipo-view';

const TODAY = new Date(2026, 11, 6);

function ipo(extra: Partial<IpoListing>): IpoListing {
  return { market: 'India', id: 'a', name: 'Acme', status: 'upcoming', date: '2026-12-08', currency: 'INR', ...extra };
}

describe('days', () => {
  it('reads a day without shifting it by the time zone', () => {
    expect(parseDay('2026-12-08')?.getDate()).toBe(8);
    expect(parseDay('08/12/2026')).toBeNull();
    expect(formatDay('2026-12-08')).toBe('08 Dec 2026');
    expect(formatDay(undefined)).toBe('—');
  });

  it('counts whole days from today', () => {
    expect(daysFromToday('2026-12-08', TODAY)).toBe(2);
    expect(daysFromToday('2026-12-06', TODAY)).toBe(0);
    expect(daysFromToday('2026-12-01', TODAY)).toBe(-5);
    expect(daysFromToday(undefined, TODAY)).toBeNull();
  });
});

describe('describeTiming', () => {
  it('says when bidding opens or closes', () => {
    expect(describeTiming(ipo({}), TODAY)).toBe('Bidding opens in 2 days');
    expect(describeTiming(ipo({ date: '2026-12-07' }), TODAY)).toBe('Bidding opens tomorrow');
    expect(describeTiming(ipo({ status: 'open', date: '2026-12-04', endDate: '2026-12-06' }), TODAY)).toBe('Bidding closes today');
    expect(describeTiming(ipo({ status: 'closed', endDate: '2026-12-05' }), TODAY)).toBe('Bidding closed yesterday');
  });

  it('describes the US statuses', () => {
    expect(describeTiming(ipo({ market: 'US', status: 'expected', date: '2026-12-10' }), TODAY)).toBe('Pricing expected in 4 days');
    expect(describeTiming(ipo({ market: 'US', status: 'expected', date: '2026-12-01' }), TODAY)).toBe(
      'Pricing was expected 5 days ago; not priced yet',
    );
    expect(describeTiming(ipo({ market: 'US', status: 'priced', date: '2026-12-02' }), TODAY)).toBe('Priced 4 days ago');
  });
});

describe('orderIpos', () => {
  const rows = ['a', 'b', 'c', 'd'].map(
    (id) => ({ market: 'US', id, name: id, status: 'expected', date: '2099-01-01', currency: 'USD' }) as IpoListing,
  );

  it('follows the saved order and leaves the others after it in their own order', () => {
    expect(orderIpos(rows, ['c', 'a']).map((ipo) => ipo.id)).toEqual(['c', 'a', 'b', 'd']);
  });

  it('ignores saved ids that are no longer listed and keeps the list when nothing is saved', () => {
    expect(orderIpos(rows, ['gone', 'b']).map((ipo) => ipo.id)).toEqual(['b', 'a', 'c', 'd']);
    expect(orderIpos(rows, []).map((ipo) => ipo.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('lists', () => {
  const items = [ipo({ id: '1', date: '2026-12-10' }), ipo({ id: '2', date: '2026-12-08' }), ipo({ id: '3', date: '' })];

  it('puts upcoming IPOs soonest first and listed ones newest first, undated last', () => {
    expect(sortIpos(items, 'upcoming').map((row) => row.id)).toEqual(['2', '1', '3']);
    expect(sortIpos(items, 'listed').map((row) => row.id)).toEqual(['1', '2', '3']);
  });

  it('filters by name, symbol or industry', () => {
    const rows = [ipo({ name: 'Mehta Hitech', industry: 'Engineering' }), ipo({ name: 'Cloud', symbol: 'CLOUD' })];

    expect(filterIpos(rows, 'engin')).toHaveLength(1);
    expect(filterIpos(rows, ' cloud ')).toHaveLength(1);
    expect(filterIpos(rows, '')).toHaveLength(2);
  });
});

describe('numbers', () => {
  it('formats prices, offer sizes and ranges', () => {
    expect(formatPriceRange(ipo({ priceLow: 142, priceHigh: 152 }))).toContain('142');
    expect(formatPriceRange(ipo({ priceLow: 142, priceHigh: 152 }))).toContain('–');
    expect(formatPriceRange(ipo({ priceLow: 99, priceHigh: 99 }))).not.toContain('–');
    expect(formatPriceRange(ipo({}))).toBe('—');
    expect(formatOfferSize(2_810_000_000, 'INR')).toBe('₹281 Cr');
    expect(formatOfferSize(430_000_000, 'INR')).toBe('₹43 Cr');
    expect(formatOfferSize(115_000_000, 'USD')).toBe('$115M');
    expect(formatOfferSize(undefined, 'USD')).toBe('—');
  });

  it('measures a price against the issue price', () => {
    expect(changeFrom(191, 201.55)).toBeCloseTo(5.52, 1);
    expect(changeFrom(0, 10)).toBeNull();
    expect(changeFrom(undefined, 10)).toBeNull();
  });

  it('works out the smallest investment as one lot at the top price', () => {
    const detail = { listing: ipo({ priceHigh: 152 }), lotSize: 98, cutOffPrice: 152 } as IndiaIpoDetail;

    expect(minimumInvestment(detail)).toBe(14_896);
    expect(minimumInvestment({ listing: ipo({}) })).toBeNull();
  });

  it('explains a failed request by its status, and uses the wait the service wrote for a 429', () => {
    expect(ipoErrorMessage({ status: 0 }, 'Could not load.')).toContain('not reachable');
    expect(ipoErrorMessage({ status: 429 }, 'Could not load.')).toBe(
      'Could not load. The data provider is busy; try again in a few minutes.',
    );
    expect(
      ipoErrorMessage({ status: 429, error: { detail: 'Too many analysis requests. Try again in 9 seconds.' } }, 'Could not load.'),
    ).toBe('Could not load. Too many analysis requests. Try again in 9 seconds.');
    expect(ipoErrorMessage({ status: 500 }, 'Could not load.')).toBe('Could not load.');
  });
});
