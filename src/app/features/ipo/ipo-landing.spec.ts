import { IpoListing } from '../../core/ipo/ipo.models';
import { ipoCards } from './ipo-landing';

const today = new Date(2027, 0, 1);
const ipo = (id: string, extra: Partial<IpoListing>): IpoListing => ({
  market: 'India',
  id,
  name: id,
  status: 'open',
  date: '2027-01-01',
  currency: 'INR',
  ...extra,
});
const idsOf = (cards: ReturnType<typeof ipoCards>) =>
  Object.fromEntries(cards.map((card) => [card.heading, card.ipos.map(({ id }) => id)]));

describe('ipoCards', () => {
  it('puts the first to close, the next to open, the biggest and the newest first', () => {
    const cards = ipoCards(
      'India',
      {
        open: [ipo('late', { endDate: '2027-01-06', offerSize: 5 }), ipo('soon', { endDate: '2027-01-02', offerSize: 9 })],
        upcoming: [ipo('far', { date: '2027-02-01', offerSize: 20 }), ipo('near', { date: '2027-01-04' })],
        listed: [ipo('old', { date: '2026-11-01' }), ipo('new', { date: '2026-12-20' })],
      },
      today,
    );

    expect(idsOf(cards)).toEqual({
      'Open now, closing soonest first': ['soon', 'late'],
      'Coming next': ['near', 'far'],
      'Biggest open and coming': ['far', 'soon', 'late'],
      'Recently listed': ['new', 'old'],
    });
  });

  it('leaves out a US IPO whose expected day has passed, and shows at most six', () => {
    const expected = Array.from({ length: 8 }, (_, index) => ipo(`e${index}`, { date: `2027-01-0${index + 1}` }));
    const cards = idsOf(ipoCards('US', { expected: [ipo('passed', { date: '2026-12-30' }), ...expected], priced: [] }, today));

    expect(cards['Coming next']).toEqual(['e0', 'e1', 'e2', 'e3', 'e4', 'e5']);
    expect(Object.keys(cards)).toEqual(['Coming next', 'Biggest coming', 'Recently priced']);
  });
});
