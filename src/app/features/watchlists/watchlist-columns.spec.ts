import { WATCHLIST_COLUMNS } from './watchlist-columns';

describe('WATCHLIST_COLUMNS', () => {
  it('lists the date columns together in their own group', () => {
    const dated = WATCHLIST_COLUMNS.filter((column) => column.group === 'Last updated').map((column) => column.key);
    expect(dated).toEqual(['priceAsOf', 'fundamentalsAsOf']);
  });
});
