/** What an ETF invests in, in words a person recognises, so that a handful of groups shows where the money is. */
interface Category {
  name: string;
  /** What to call it beside the sectors; only for what is not shares of companies. */
  notCompanies?: string;
  pattern: RegExp;
}

/** The first one that fits counts, so the special ones stand before the broad ones. */
const CATEGORIES: readonly Category[] = [
  { name: 'Leveraged & inverse ETFs', pattern: /leveraged|inverse|volatility \(|^volatility$|\b[23]x\b/i },
  { name: 'Mining & materials ETFs', pattern: /miner|mining|materials|industrial metals|rare earth|copper|metals|chemicals|lithium/i },
  {
    name: 'Gold & commodity ETFs',
    notCompanies: 'Gold & commodities',
    pattern: /\b(gold|silver|platinum|palladium)\b|commodit|oil & natural gas \(/i,
  },
  { name: 'Crypto ETFs', notCompanies: 'Crypto', pattern: /bitcoin|ethereum|\bcrypto/i },
  {
    name: 'Bond & cash ETFs',
    notCompanies: 'Bonds & cash',
    pattern:
      /bond|treasury|t-bill|ultra-short|liquid|overnight|maturity|municipal|mortgage-backed|aggregate|tips \(|junk|floating rate|g-sec|gilt|corporate$|currency/i,
  },
  {
    name: 'Whole-market ETFs',
    pattern:
      /s&p 500|nasdaq.?100|\bqqq\b|dow\b|total (us )?(stock )?market|total world|(large|mid|small|micro) cap|equal weight|nifty 50|next 50|sensex|russell/i,
  },
  {
    name: 'Technology ETFs',
    pattern:
      /techno(?!.*bio)|semi|chip|memory|robot|artificial|\bai\b|cyber|cloud|internet|software|quantum|photon|optic|innovation|digital|\bit\b|magnificent|gaming|blockchain/i,
  },
  { name: 'Energy & power ETFs', pattern: /energy|power|uranium|nuclear|utilit|solar|\boil\b|batter/i },
  { name: 'Healthcare ETFs', pattern: /health|biotech|pharma|medical|genom|cannabis/i },
  {
    name: 'Industry & defence ETFs',
    pattern: /defen[cs]e|aerospace|industrial|infrastructure|transport|railway|manufactur|homebuild|psu \/|\bspace\b/i,
  },
  { name: 'Financial ETFs', pattern: /bank|financ|insurance|capital market/i },
  { name: 'Consumer ETFs', pattern: /consum|retail|fmcg|staples|\bauto\b|travel|tourism/i },
  { name: 'Real estate ETFs', pattern: /real estate|realty|reit/i },
  { name: 'Dividend & income ETFs', pattern: /dividend|income|covered call|preferred/i },
  {
    name: 'International ETFs',
    pattern: /international|emerging|developed markets|europe|japan|china|country|(?<!nifty )\bindia\b|world/i,
  },
  { name: 'Strategy ETFs', pattern: /value|momentum|quality|factor|low vol|growth|esg|shariah|multi-asset|hybrid|buffer|\bipo\b/i },
];

interface EtfWords {
  name: string;
  /** Saved by the person with the holding. */
  sector?: string | null;
}

/** By its types on the ETFs page, else the sector the person saved with it, else its name. */
function find(etf: EtfWords, types: readonly string[]): Category | undefined {
  return [...types, etf.sector ?? '', etf.name].map((text) => CATEGORIES.find(({ pattern }) => pattern.test(text))).find(Boolean);
}

export function etfCategory(etf: EtfWords, types: readonly string[]): string {
  return find(etf, types)?.name ?? 'Other ETFs';
}

/** "Gold & commodities" for a gold trust; null for an ETF that holds shares of companies. */
export function notCompaniesName(etf: EtfWords, types: readonly string[]): string | null {
  return find(etf, types)?.notCompanies ?? null;
}
