/**
 * The eleven sectors of the US market. Finnhub names industries, FMP names sectors and a person types their own word, so each
 * is brought back to one of these. The first pattern that fits counts.
 */
const SECTORS: readonly [name: string, pattern: RegExp][] = [
  ['Technology', /^communications$|communications? equipment/i],
  ['Healthcare', /health|biotech|pharma|medical|life science|drug/i],
  ['Real estate', /real estate|reit/i],
  ['Financials', /bank|financ|insurance|capital market|asset management/i],
  ['Communication services', /communication|telecom|media|entertainment|interactive/i],
  [
    'Industrials',
    /industrial|machinery|electrical|aerospace|defen[cs]e|airline|railroad|road & rail|transport|logistic|marine|building|construction|engineering|commercial services|professional services|trading compan|infrastructure/i,
  ],
  ['Utilities', /utilit|^power|water/i],
  ['Energy', /energy|oil|gas|uranium|nuclear|coal|solar/i],
  ['Materials', /material|metal|mining|chemical|paper|forest|packaging|steel|rare earth|gold|silver/i],
  ['Consumer staples', /defensive|staple|food|beverage|tobacco|household|grocer|personal products/i],
  [
    'Consumer goods & retail',
    /consumer|cyclical|retail|e-commerce|\bauto(s|motive|mobiles?)?\b|textile|apparel|hotel|restaurant|leisure|travel|distributors|luxury|homebuild/i,
  ],
  [
    'Technology',
    /techno|semi|chip|software|hardware|computer|electronic|cyber|cloud|internet|robot|artificial|quantum|photon|optic|\bai\b|\bit\b/i,
  ],
];

/** Null for a word that names no sector, such as "ETF". */
export function standardSector(text: string | null | undefined): string | null {
  const word = text?.trim() ?? '';
  return SECTORS.find(([, pattern]) => pattern.test(word))?.[0] ?? null;
}
