/**
 * Tells an ETF that holds gold, crypto or bonds from one that holds shares of companies. The first pattern that fits counts, so
 * miners stand before gold. Null is for what holds companies.
 */
const KINDS: readonly [name: string | null, pattern: RegExp][] = [
  [null, /leveraged|inverse|volatility \(|^volatility$|\b[23]x\b/i],
  [null, /miner|mining|materials|industrial metals|rare earth|copper|metals|chemicals|lithium/i],
  ['Gold & commodities', /\b(gold|silver|platinum|palladium)\b|commodit|oil & natural gas \(/i],
  ['Crypto', /bitcoin|ethereum|\bcrypto/i],
  [
    'Bonds & cash',
    /bond|treasury|t-bill|ultra-short|liquid|overnight|maturity|municipal|mortgage-backed|aggregate|tips \(|junk|floating rate|g-sec|gilt|corporate$|currency/i,
  ],
  [
    null,
    /s&p 500|nasdaq.?100|\bqqq\b|dow\b|total (us )?(stock )?market|total world|(large|mid|small|micro) cap|equal weight|nifty 50|next 50|sensex|russell/i,
  ],
  [
    null,
    /techno(?!.*bio)|semi|chip|memory|robot|artificial|\bai\b|cyber|cloud|internet|software|quantum|photon|optic|innovation|digital|\bit\b|magnificent|gaming|blockchain/i,
  ],
  [null, /energy|power|uranium|nuclear|utilit|solar|\boil\b|batter/i],
  [null, /health|biotech|pharma|medical|genom|cannabis/i],
  [null, /defen[cs]e|aerospace|industrial|infrastructure|transport|railway|manufactur|homebuild|psu \/|\bspace\b/i],
  [null, /bank|financ|insurance|capital market/i],
  [null, /consum|retail|fmcg|staples|\bauto\b|travel|tourism/i],
  [null, /real estate|realty|reit/i],
  [null, /dividend|income|covered call|preferred/i],
  [null, /international|emerging|developed markets|europe|japan|china|country|(?<!nifty )\bindia\b|world/i],
  [null, /value|momentum|quality|factor|low vol|growth|esg|shariah|multi-asset|hybrid|buffer|\bipo\b/i],
];

interface EtfWords {
  name: string;
  /** Saved by the person with the holding. */
  sector?: string | null;
}

/**
 * "Gold & commodities" for a gold trust; null for an ETF that holds shares of companies. By its types on the ETFs page, else the
 * sector the person saved with it, else its name.
 */
export function notCompaniesName(etf: EtfWords, types: readonly string[]): string | null {
  const kinds = [...types, etf.sector ?? '', etf.name].map((text) => KINDS.find(([, pattern]) => pattern.test(text)));
  return kinds.find(Boolean)?.[0] ?? null;
}
