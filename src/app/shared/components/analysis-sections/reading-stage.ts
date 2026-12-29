/**
 * The order every AI analysis is shown and read in: what it is and the verdict, how it earns, whether the numbers are healthy, how it
 * compares, whether the price is fair, what can lift it, what can go wrong, then news and what to check next. The iOS app has the same
 * order (`ReadingOrder.swift`); change both together.
 */
export type ReadingStage = 'business' | 'numbers' | 'position' | 'price' | 'growth' | 'risk' | 'more';

/** The first match wins, so "Business risks" is about risk and "Returns vs peers" about the numbers. */
const STAGE_WORDS: readonly [ReadingStage, RegExp][] = [
  ['risk', /\b(risks?|wrong|fails?|red flags?|threats?|headwinds?)\b/i],
  ['price', /\b(valuation|valued|fair value|share price|price targets?|multiples)\b/i],
  [
    'numbers',
    /\b(earnings|profitability|margins?|returns?|balance sheet|cash flows?|financials?|fundamentals?|scorecard|debt|dividends?|management|ownership|shareholding|capital allocation|costs?)\b/i,
  ],
  ['position', /\b(competitors?|competition|competitive|moat|peers?|swot|strengths?|weakness(es)?|market share)\b/i],
  ['growth', /\b(growth|opportunit(y|ies)|catalysts?|outlook|future|drivers?|tailwinds?|scenarios?|forecasts?|guidance|estimates?)\b/i],
  [
    'business',
    /\b(at a glance|products?|services?|business|industry|value chain|inputs?|suppl(y|iers?)|raw materials?|revenue|segments?|customers?|clients?|partners?|partnerships?|alliances?|order book|technology|composition)\b/i,
  ],
];

/** Where a part that the prompt named belongs, from the words of its title. */
export function stageOf(title: string): ReadingStage {
  return STAGE_WORDS.find(([, words]) => words.test(title))?.[0] ?? 'more';
}
