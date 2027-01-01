/** Habits that cost money in stocks and ETFs, found in what the person holds and sold. Facts to look at, not advice. */
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { formatDate } from '../../../core/preferences/display-format';
import { formatShare } from '../../dashboard/dashboard-format';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { SoldStock } from '../holdings/stock-sale-calculations';
import { FundSlice } from '../mutual-funds/fund-calculations';
import { FundPair } from '../mutual-funds/fund-overlap';
import { NOTABLE_CHANGE } from '../mutual-funds/fund-sale-review';
import { Pattern, plural, signed, smallPositions, sum, winnersSoldLosersKept, yearAfter } from './pattern';

export interface StockPatternFacts {
  market: WatchlistMarket;
  rows: readonly HoldingRow[];
  sold: readonly SoldStock[];
  /** The holdings by sector, with ETFs looked through where that is known. */
  sectors: readonly FundSlice[];
  /** Two ETFs with companies in common. */
  pairs: readonly FundPair[];
  /** The limits the person set on the Rebalance tab, in percent. */
  maxHolding: number;
  maxSector: number;
  /** How to write an amount in the market's currency. */
  money: (amount: number) => string;
}

const ALIKE_PERCENT = 50;
/** These are no sector to have too much of. */
const NO_SECTOR: readonly string[] = ['Sector not known', 'Gold & commodities', 'Bonds & cash', 'Crypto'];

export function stockPatterns(facts: StockPatternFacts): Pattern[] {
  const held = facts.rows.flatMap(({ holding, invested, currentValue }) =>
    invested === null || currentValue === null ? [] : [{ key: holding.symbol, name: holding.symbol, cost: invested, value: currentValue }],
  );
  return [
    soldTooEarly(facts),
    winnersSoldLosersKept(held, facts.sold, facts.money),
    shortHolds(facts),
    tooMuchInOne(facts),
    // What India's ETFs hold is not known.
    ...(facts.market === 'US' ? [etfsAlike(facts)] : []),
    smallPositions(held, 'stocks and ETFs', facts.money),
  ];
}

function soldTooEarly({ sold, money }: StockPatternFacts): Pattern {
  const later = sold.flatMap(({ sale, review }) => (review.worth === null ? [] : [{ sale, worth: review.worth }]));
  const received = sum(later, ({ sale }) => sale.amount);
  const missed = sum(later, ({ worth }) => worth) - received;
  const isEarly = received > 0 && (missed / received) * 100 > NOTABLE_CHANGE;
  return {
    title: 'Sold too early?',
    tone: !later.length ? 'unknown' : isEarly ? 'watch' : 'fine',
    finding: !later.length
      ? sold.length
        ? 'No newer price than your sales yet.'
        : 'You have not sold anything yet.'
      : isEarly
        ? `Shares you sold would be worth ${money(missed)} more now.`
        : missed > 0
          ? 'What you sold has hardly gained since.'
          : `What you sold is worth ${money(-missed)} less now.`,
    rows: later
      .map(({ sale, worth }) => ({
        key: String(sale.id),
        name: sale.symbol,
        detail: `Sold on ${formatDate(sale.saleDate)} for ${money(sale.amount)}; worth ${money(worth)} now`,
        value: signed(sale.amount - worth, money),
        sign: sale.amount - worth,
      }))
      .sort((first, second) => first.sign - second.sign),
    note: 'What the same shares would be worth now. It does not count dividends, stock splits or what you did with the money since.',
  };
}

function shortHolds({ market, sold, money }: StockPatternFacts): Pattern {
  const judged = sold.filter(({ sale }) => sale.boughtDate);
  const short = judged.filter(({ sale }) => sale.boughtDate && sale.saleDate <= yearAfter(sale.boughtDate));
  return {
    title: 'Short holds',
    tone: !judged.length ? 'unknown' : short.length ? 'watch' : 'fine',
    finding: !judged.length
      ? 'No sale with a day of purchase to judge yet.'
      : short.length
        ? `${short.length} of ${judged.length} ${plural(judged.length, 'sale')} came within a year of buying.`
        : 'Everything you sold was held for more than a year.',
    rows: short
      .map(({ sale, profit }) => ({
        key: String(sale.id),
        name: sale.symbol,
        detail: `Bought on ${formatDate(sale.boughtDate)}, sold on ${formatDate(sale.saleDate)}`,
        value: signed(profit ?? 0, money),
        sign: profit ?? 0,
      }))
      .sort((first, second) => second.sign - first.sign),
    note: `${
      market === 'US'
        ? 'In the US, a gain on shares held for a year or less is usually taxed like income, often at a higher rate.'
        : 'In India, a gain on listed shares held for a year or less is taxed at a higher rate.'
    } Sales without a day of purchase are left out.`,
  };
}

function tooMuchInOne({ rows, sectors, maxHolding, maxSector, money }: StockPatternFacts): Pattern {
  const total = sum(rows, ({ currentValue }) => currentValue ?? 0);
  // An ETF spreads the money by itself, so only single companies count.
  const companies = rows
    .filter(({ holding }) => holding.assetType === 'STOCK')
    .map(({ holding, currentValue }) => ({ name: holding.symbol, amount: currentValue ?? 0, share: ((currentValue ?? 0) / total) * 100 }))
    .filter(({ share }) => share > maxHolding);
  const crowded = sectors.filter(({ name, share }) => !NO_SECTOR.includes(name) && share > maxSector);
  const parts = [
    companies.length ? `${companies.length} ${companies.length === 1 ? 'company' : 'companies'} above ${maxHolding}%` : '',
    crowded.length ? `${crowded.length} ${plural(crowded.length, 'sector')} above ${maxSector}%` : '',
  ].filter(Boolean);
  const toRow = (kind: string) => (one: { name: string; amount: number; share: number }) => ({
    key: `${kind}-${one.name}`,
    name: one.name,
    detail: `${kind}, ${money(one.amount)}`,
    value: formatShare(one.share),
    sign: 0,
  });
  return {
    title: 'Too much in one place',
    tone: !total ? 'unknown' : parts.length ? 'watch' : 'fine',
    finding: !total
      ? 'Nothing with a value yet.'
      : parts.length
        ? `You have ${parts.join(' and ')}.`
        : `No company is above ${maxHolding}% and no sector above ${maxSector}%.`,
    rows: total
      ? [...companies.sort((first, second) => second.share - first.share).map(toRow('Company')), ...crowded.map(toRow('Sector'))]
      : [],
    note: 'One bad result then hits everything. The limits are yours: change them on the Rebalance tab.',
  };
}

function etfsAlike({ rows, pairs }: StockPatternFacts): Pattern {
  const alike = pairs.filter(({ overlap }) => overlap >= ALIKE_PERCENT);
  const hasTwo = rows.filter(({ holding }) => holding.assetType === 'ETF').length > 1;
  return {
    title: 'ETFs that hold the same',
    tone: !hasTwo ? 'unknown' : alike.length ? 'watch' : 'fine',
    finding: !hasTwo
      ? 'Shown when you hold two or more ETFs.'
      : alike.length
        ? `${alike.length} ${plural(alike.length, 'pair')} of ETFs hold mostly the same companies.`
        : 'No two of your ETFs hold mostly the same companies, as far as their companies are known.',
    rows: alike.map(({ key, first, second, overlap }) => ({
      key,
      name: first,
      detail: `and ${second}`,
      value: `${formatShare(overlap)} the same`,
      sign: 0,
    })),
    note: `Two such ETFs rise and fall together, so the second adds little safety but a second yearly fee. A pair is listed from ${ALIKE_PERCENT}% the same.`,
  };
}
