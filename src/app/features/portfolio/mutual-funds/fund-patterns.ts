/** Habits that cost money in mutual funds, found in what the person holds and sold. Facts to look at, not advice. */
import { MfFundDetail } from '../../../core/mutual-funds/mutual-fund.models';
import { formatDate } from '../../../core/preferences/display-format';
import { formatShare } from '../../dashboard/dashboard-format';
import { Pattern, plural, signed, smallPositions, sum, winnersSoldLosersKept, yearAfter } from '../patterns/pattern';
import { FundPosition } from './fund-calculations';
import { FundPair } from './fund-overlap';
import { reviewSale, reviewSales } from './fund-sale-review';
import { SoldFund } from './fund-sales';

export interface PatternFacts {
  positions: readonly FundPosition[];
  sold: readonly SoldFund[];
  funds: ReadonlyMap<string, MfFundDetail>;
  pairs: readonly FundPair[];
  /** How to write an amount in rupees. */
  money: (amount: number) => string;
}

/** Smaller differences than these are noise. */
const BEHIND_POINTS = 1;
const ALIKE_PERCENT = 50;
const ONE_HOUSE_PERCENT = 50;

/** Categories whose funds differ on purpose, such as two themes, so neither their number nor their average says much. */
const MIXED_CATEGORIES: readonly string[] = [
  'equity-sectoral',
  'equity-thematic',
  'equity-international',
  'debt-target-maturity',
  'debt-others',
  'other-other',
];

export function fundPatterns(facts: PatternFacts): Pattern[] {
  const { positions, sold, money } = facts;
  const held = positions.flatMap(({ key, name, valuedInvested, currentValue }) =>
    currentValue === null ? [] : [{ key, name, cost: valuedInvested, value: currentValue }],
  );
  return [
    soldTooEarly(facts),
    winnersSoldLosersKept(held, sold, money),
    againstSimilarFunds(facts),
    shortHolds(facts),
    tooMuchOfTheSame(facts),
    oneFundHouse(facts),
    smallPositions(held, 'funds', money),
    yearlyCost(facts),
  ];
}

function soldTooEarly({ sold, funds, money }: PatternFacts): Pattern {
  const later = sold.flatMap(({ sale }) => {
    const { worth, navDate } = reviewSale(sale, funds.get(sale.schemeCode));
    return worth !== null && navDate ? [{ sale, navDate, worth }] : [];
  });
  const total = reviewSales(
    sold.map(({ sale }) => sale),
    funds,
  );
  const missed = total.change ?? 0;
  const base = {
    title: 'Sold too early?',
    rows: later
      .map(({ sale, navDate, worth }) => ({
        key: String(sale.id),
        name: sale.fundName,
        detail: `Sold on ${formatDate(sale.saleDate)} for ${money(sale.amount)}; worth ${money(worth)} on ${formatDate(navDate)}`,
        value: signed(sale.amount - worth, money),
        sign: sale.amount - worth,
      }))
      .sort((first, second) => first.sign - second.sign),
    note: 'What the same units would be worth now. It does not count what you did with the money since.',
  };
  if (!later.length) {
    return { ...base, tone: 'unknown', finding: sold.length ? 'No newer NAV than your sales yet.' : 'You have not sold a fund yet.' };
  }
  return total.verdict === 'early'
    ? { ...base, tone: 'watch', finding: `Units you sold would be worth ${money(missed)} more now.` }
    : {
        ...base,
        tone: 'fine',
        finding: missed > 0 ? 'What you sold has hardly gained since.' : `What you sold is worth ${money(-missed)} less now.`,
      };
}

function againstSimilarFunds({ positions }: PatternFacts): Pattern {
  const compared = positions.flatMap(({ key, name, fund, planType }) => {
    const result = fund && ownAndAverage(fund, planType === 'REGULAR');
    return result ? [{ key, name, ...result, ahead: result.own - result.average, isMixed: isMixed(fund) }] : [];
  });
  const judged = compared.filter((one) => !one.isMixed);
  const behind = judged.filter(({ ahead }) => ahead <= -BEHIND_POINTS).length;
  return {
    title: 'Against similar funds',
    tone: !judged.length ? 'unknown' : behind ? 'watch' : 'fine',
    finding: !judged.length
      ? 'No category average to compare with yet.'
      : behind
        ? `${behind} of ${judged.length} ${plural(judged.length, 'fund')} returned less than the average of ${behind === 1 ? 'its' : 'their'} category.`
        : 'Your funds keep up with the average of their categories.',
    rows: compared
      .map(({ key, name, period, own, average, ahead, isMixed: mixed }) => ({
        key,
        name,
        detail: `${period}: ${formatShare(own)}, category ${formatShare(average)}${mixed ? '. Funds of this category differ a lot, so it is not counted' : ''}`,
        value: `${ahead > 0 ? '+' : ''}${ahead.toFixed(2)} points`,
        sign: Math.abs(ahead) < BEHIND_POINTS || mixed ? 0 : ahead,
      }))
      .sort((first, second) => parseFloat(first.value) - parseFloat(second.value)),
    note: "The fund's own published return, not yours, which depends on when you bought. One weak year says little; look at three.",
  };
}

/** Over three years when known, or else over one. */
function ownAndAverage({ returns, plans }: MfFundDetail, isRegular: boolean): { period: string; own: number; average: number } | null {
  const own = isRegular ? plans.find(({ planType }) => planType?.toUpperCase() === 'REGULAR') : returns;
  const { categoryReturn3y, categoryReturn1y } = returns ?? {};
  if (own?.return3y != null && categoryReturn3y != null) {
    return { period: 'Per year over 3 years', own: own.return3y, average: categoryReturn3y };
  }
  return own?.return1y != null && categoryReturn1y != null ? { period: 'Over 1 year', own: own.return1y, average: categoryReturn1y } : null;
}

function shortHolds({ sold, funds, money }: PatternFacts): Pattern {
  // Short holds are what debt funds are for.
  const judged = sold.filter(({ sale, lots }) => funds.get(sale.schemeCode)?.category.group !== 'Debt' && lots.some(({ date }) => date));
  const short = judged.flatMap(({ sale, lots }) => {
    const units = sum(lots, (lot) => (lot.date && sale.saleDate <= yearAfter(lot.date) ? lot.units : 0));
    return units ? [{ sale, amount: (sale.amount * units) / sale.units, percent: (units / sale.units) * 100 }] : [];
  });
  return {
    title: 'Short holds',
    tone: !judged.length ? 'unknown' : short.length ? 'watch' : 'fine',
    finding: !judged.length
      ? 'No sale with known purchase dates to judge yet.'
      : short.length
        ? `${short.length} of ${judged.length} ${plural(judged.length, 'sale')} included units held for a year or less.`
        : 'Every unit you sold was held for more than a year.',
    rows: short
      .sort((first, second) => second.amount - first.amount)
      .map(({ sale, amount, percent }) => ({
        key: String(sale.id),
        name: sale.fundName,
        detail: [`${formatShare(percent)} of the units sold on ${formatDate(sale.saleDate)}`, exitLoadOf(funds.get(sale.schemeCode))]
          .filter(Boolean)
          .join('. '),
        value: money(amount),
        sign: 0,
      })),
    note: 'Gains on equity funds held for a year or less are taxed at a higher rate, and an exit load may apply. The exit load shown is the one of today. Debt funds are left out.',
  };
}

function exitLoadOf(fund: MfFundDetail | undefined): string {
  const text = fund?.exitLoad?.trim() ?? '';
  return !text || text.toLowerCase() === 'nil' ? '' : text;
}

function tooMuchOfTheSame({ positions, pairs }: PatternFacts): Pattern {
  const byCategory = new Map<string, { name: string; funds: Map<string, string> }>();
  // A running SIP whose units are all sold has nothing invested now.
  for (const { schemeCode, name, fund } of positions.filter(({ invested }) => invested > 0)) {
    if (fund && !isMixed(fund)) {
      const known = byCategory.get(fund.category.key) ?? { name: `${fund.category.group}: ${fund.category.name}`, funds: new Map() };
      known.funds.set(schemeCode, name);
      byCategory.set(fund.category.key, known);
    }
  }
  const crowded = [...byCategory].filter(([, { funds }]) => funds.size > 1);
  const alike = pairs.filter(({ overlap }) => overlap >= ALIKE_PERCENT);
  const findings = [
    crowded.length ? `${crowded.length} ${crowded.length === 1 ? 'category' : 'categories'} with more than one fund` : '',
    alike.length ? `${alike.length} ${plural(alike.length, 'pair')} of funds with mostly the same companies` : '',
  ].filter(Boolean);
  const hasTwo = new Set(positions.map(({ schemeCode }) => schemeCode)).size > 1;
  return {
    title: 'Too much of the same',
    tone: !hasTwo ? 'unknown' : findings.length ? 'watch' : 'fine',
    finding: !hasTwo
      ? 'Shown when you hold two or more funds.'
      : findings.length
        ? `You have ${findings.join(' and ')}.`
        : 'Your funds are of different categories and hold different companies.',
    rows: [
      ...crowded
        .sort(([, first], [, second]) => second.funds.size - first.funds.size)
        .map(([key, { name, funds }]) => ({ key, name, detail: [...funds.values()].join(', '), value: `${funds.size} funds`, sign: 0 })),
      ...alike.map(({ key, first, second, overlap }) => ({
        key,
        name: first,
        detail: `and ${second}`,
        value: `${formatShare(overlap)} the same`,
        sign: 0,
      })),
    ],
    note: `Two such funds rise and fall together, so the second adds little safety. A pair is listed from ${ALIKE_PERCENT}% the same. Sectoral, thematic and international funds of one category are not counted, because they differ.`,
  };
}

function oneFundHouse({ positions, money }: PatternFacts): Pattern {
  const houses = new Map<string, { value: number; funds: Set<string> }>();
  for (const { schemeCode, fund, currentValue } of positions) {
    if (fund?.amc?.name && currentValue) {
      const house = houses.get(fund.amc.name) ?? { value: 0, funds: new Set<string>() };
      house.value += currentValue;
      house.funds.add(schemeCode);
      houses.set(fund.amc.name, house);
    }
  }
  const total = sum([...houses.values()], ({ value }) => value);
  const shares = [...houses]
    .map(([name, house]) => ({ name, ...house, share: (house.value / total) * 100 }))
    .sort((a, b) => b.share - a.share);
  const isJudged = sum(shares, ({ funds }) => funds.size) > 1;
  const [largest] = shares;
  const isOne = isJudged && largest.share > ONE_HOUSE_PERCENT;
  return {
    title: 'All with one fund house',
    tone: !isJudged ? 'unknown' : isOne ? 'watch' : 'fine',
    finding: !isJudged
      ? 'Shown when you hold two or more funds.'
      : `${largest.name} manages ${formatShare(largest.share)} of your fund money${isOne ? '.' : ', the largest part.'}`,
    rows: isJudged
      ? shares.map(({ name, value, funds, share }) => ({
          key: name,
          name,
          detail: `${funds.size} ${plural(funds.size, 'fund')}, ${money(value)}`,
          value: formatShare(share),
          sign: 0,
        }))
      : [],
    note: `The funds of one house often share the same managers and research, so one wrong view hits them all. Worth a look from ${ONE_HOUSE_PERCENT}% with one house.`,
  };
}

function yearlyCost({ positions, money }: PatternFacts): Pattern {
  const costs = positions.flatMap(({ key, name, fund, planType, currentValue }) => {
    const isRegular = planType === 'REGULAR';
    const ratio = isRegular ? fund?.plans.find((plan) => plan.planType?.toUpperCase() === 'REGULAR')?.expenseRatio : fund?.expenseRatio;
    if (!currentValue || ratio == null) {
      return [];
    }
    const extraRatio = isRegular && fund?.expenseRatio != null ? Math.max(0, ratio - fund.expenseRatio) : 0;
    return [{ key, name, ratio, value: currentValue, cost: (currentValue * ratio) / 100, extra: (currentValue * extraRatio) / 100 }];
  });
  const total = sum(costs, ({ cost }) => cost);
  const extra = sum(costs, (one) => one.extra);
  const average = costs.length ? (total / sum(costs, ({ value }) => value)) * 100 : 0;
  const left = positions.filter(({ invested }) => invested > 0).length - costs.length;
  return {
    title: 'Yearly cost',
    tone: !costs.length ? 'unknown' : extra ? 'watch' : 'fine',
    finding: !costs.length
      ? 'No fund with a value and an expense ratio yet.'
      : `About ${money(total)} a year, ${average.toFixed(2)}% of the value.${extra ? ` ${money(extra)} of it is for Regular plans.` : ''}`,
    rows: costs
      .sort((first, second) => second.cost - first.cost)
      .map((one) => ({
        key: one.key,
        name: one.name,
        detail: `${one.ratio.toFixed(2)}% of ${money(one.value)}${one.extra ? `. The Direct plan would cost ${money(one.extra)} less` : ''}`,
        value: money(one.cost),
        sign: one.extra ? -1 : 0,
      })),
    note: `The NAV already has these costs taken off, so you never see them as a payment. Moving to a Direct plan counts as a sale, with tax and exit load.${left > 0 ? ` Left out, because their value or ratio is not known: ${left} ${plural(left, 'fund')}.` : ''}`,
  };
}

function isMixed(fund: MfFundDetail | null): boolean {
  return !!fund && MIXED_CATEGORIES.includes(fund.category.key);
}
