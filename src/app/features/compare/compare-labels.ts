/** Which end of a figure is the good one. Figures where that depends on the reader (P/E, size, beta) have none. */
export type BetterWhen = 'higher' | 'lower';

const WORDINGS: readonly [RegExp, string][] = [
  [/[‐‑‒–—]/g, '-'],
  [/\b(\d+)[ -]?(years?|yr?s?)\b/g, '$1y'],
  [/\b(\d+)[ -]?(months?|m)\b/g, '$1m'],
  [/\b(\d+)[ -]?(weeks?|w)\b/g, '$1w'],
  [/\b(fy ?\d+|ttm|yoy|\d{4}-\d\d-\d\d)\b/g, ' '],
  [/\breturn on equity\b/g, 'roe'],
  [/\breturn on capital employed\b/g, 'roce'],
  [/\breturn on assets\b/g, 'roa'],
  [/\bprice[ -]to[ -]earnings\b|\bp\/e\b/g, 'pe'],
  [/\bprice[ -]to[ -]book( value)?\b|\bp\/b\b/g, 'pb'],
  [/\bev ?(\/|to) ?ebitda\b/g, 'evebitda'],
  [/\bmarket (capitali[sz]ation|cap|value)\b/g, 'marketcap'],
  [/\bassets under management\b|\bfund size\b/g, 'aum'],
  [/\b(holdings count|number of holdings)\b/g, 'holdings'],
  [/\b(inception|launch) date\b/g, 'launch'],
  [/\bnet income\b/g, 'net profit'],
  [/\bnet profit margin\b/g, 'net margin'],
  [/\b(standard deviation|(annuali[sz]ed )?volatility)\b/g, 'volatility'],
  [/\b(max|maximum|largest|biggest) (drawdown|fall)\b/g, 'drawdown'],
  // A CAGR without its period covers several years: not the same as one year's growth.
  [/^(?!.*\b\d+y\b)(.*)\bcagr\b/, '$1growth multiyear'],
  [/\bcagr\b/g, 'growth'],
  [/\b(annuali[sz]ed|ann)\b/g, 'annualized'],
  [/\b(trailing|annual|ratio|direct|to|of|the|a|vs)\b/g, ' '],
  [/[^a-z0-9]+/g, ' '],
];

/**
 * What a figure is about, whatever the AI called it, so that "Market Cap" and "Market Value" or "3Y Revenue CAGR" and
 * "Revenue Growth (3 Years)" share a row. A period stays part of it: a 3-year figure never sits beside a 5-year one.
 */
export function factKey(label: string): string {
  const text = WORDINGS.reduce((value, [pattern, word]) => value.replace(pattern, word), label.toLowerCase());
  return [...new Set(text.split(' ').filter(Boolean))].sort().join(' ') || label.trim().toLowerCase();
}

const HIGHER = new Set([
  'roe',
  'roce',
  'roa',
  'growth revenue',
  'earnings growth',
  'eps growth',
  'gross margin',
  'margin net',
  'margin operating',
  'ebitda margin',
  'ebit margin',
  'fcf margin',
  'coverage interest',
  'sharpe',
  'sortino',
  'alpha',
]);
const LOWER = new Set(['expense', 'error tracking', 'debt equity', 'drawdown']);

/** The good end of a figure the AI named; undefined when there is no clear one. */
export function betterWhen(key: string): BetterWhen | undefined {
  const name = key.replace(/\b\d+[ymw]\b/g, '').replace(/\s+/g, ' ');
  if (HIGHER.has(name.trim())) {
    return 'higher';
  }
  return LOWER.has(name.trim()) ? 'lower' : undefined;
}

/** A return period in one spelling ("1-Year", "1Y" and "1 Year" are all "1 year"); other texts stay as they are. */
export function periodLabel(period: string): string {
  const match = /^(\d+)[ -‑]?(y|m|w|d)[a-z]*\.?(.*)$/i.exec(period.trim());
  if (!match) {
    return period.trim();
  }
  const unit = { y: 'year', m: 'month', w: 'week', d: 'day' }[match[2].toLowerCase()];
  const count = Number(match[1]);
  const isYearly = /\b(ann|annuali[sz]ed|cagr|p\.?a)\b/i.test(match[3]);
  const rest = isYearly ? ' a year' : match[3].trim() ? ` ${match[3].trim()}` : '';
  return `${count} ${unit}${count === 1 ? '' : 's'}${rest}`;
}

/** The number in a figure's text and its unit; null when the text holds no number, more than one, or a money amount. */
export function readFigure(text: string): { value: number; isPercent: boolean } | null {
  const plain = text.replace(/−/g, '-').replace(/(\d),(?=\d)/g, '$1');
  const numbers = plain.match(/-?\d+(\.\d+)?/g);
  if (numbers?.length !== 1 || /[₹$€£]|\b(rs|inr|usd|cr|crore|million|billion)\b/i.test(plain)) {
    return null;
  }
  return { value: Number(numbers[0]), isPercent: plain.includes('%') };
}
