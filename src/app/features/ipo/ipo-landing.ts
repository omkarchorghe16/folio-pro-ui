import { IpoListing, IpoMarket } from '../../core/ipo/ipo.models';
import { daysFromToday } from './ipo-view';

export interface IpoCard {
  heading: string;
  ipos: IpoListing[];
  emptyText: string;
}

const SHOWN = 6;
const LATER = Number.MAX_SAFE_INTEGER;

/** The cards of the IPO page's default view that come from the lists the page has loaded, each at most six long. */
export function ipoCards(market: IpoMarket, byStatus: Readonly<Record<string, IpoListing[]>>, today: Date): IpoCard[] {
  const daysTo = (day: string | undefined) => daysFromToday(day, today);
  const soonest = (ipos: IpoListing[], dayOf: (ipo: IpoListing) => string | undefined) =>
    [...ipos].sort((a, b) => (daysTo(dayOf(a)) ?? LATER) - (daysTo(dayOf(b)) ?? LATER));
  const newest = (ipos: IpoListing[]) => [...ipos].sort((a, b) => (daysTo(b.date) ?? -LATER) - (daysTo(a.date) ?? -LATER));
  const of = (status: string) => byStatus[status] ?? [];

  const open = of('open');
  // The calendar keeps an IPO as expected after its day has passed; that is not coming next.
  const coming = soonest(of(market === 'US' ? 'expected' : 'upcoming'), (ipo) => ipo.date).filter((ipo) => (daysTo(ipo.date) ?? 0) >= 0);
  const biggest = [...open, ...coming].filter((ipo) => ipo.offerSize).sort((a, b) => b.offerSize! - a.offerSize!);
  const done = newest(of(market === 'US' ? 'priced' : 'listed'));
  return [
    ...(market === 'India'
      ? [{ heading: 'Open now, closing soonest first', ipos: soonest(open, (ipo) => ipo.endDate), emptyText: 'No IPO is open today.' }]
      : []),
    { heading: 'Coming next', ipos: coming, emptyText: 'No IPO is announced.' },
    {
      heading: market === 'India' ? 'Biggest open and coming' : 'Biggest coming',
      ipos: biggest,
      emptyText: 'No IPO with a known size.',
    },
    { heading: market === 'US' ? 'Recently priced' : 'Recently listed', ipos: done, emptyText: 'None in this period.' },
  ].map((card) => ({ ...card, ipos: card.ipos.slice(0, SHOWN) }));
}
