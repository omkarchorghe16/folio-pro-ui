import { AnalysisSection, AiProvider } from '../sectors/sector-research.models';

/** A group of coins on the Crypto page (Layer 1, DeFi, Meme coins…). It is the user's own. */
export interface CryptoGroup {
  id: number;
  name: string;
  description?: string | null;
  sortOrder: number;
  /** The coins in the group, in the user's order. */
  coinIds: number[];
  /** Whether the user marked the group as a favorite. */
  favorite: boolean;
}

export interface CryptoCoin {
  id: number;
  symbol: string;
  name?: string | null;
  notes?: string | null;
  favorite: boolean;
}

export interface CryptoCatalog {
  categories: CryptoGroup[];
  coins: CryptoCoin[];
}

export interface NewCryptoGroup {
  name: string;
  description: string | null;
}

export interface NewCryptoCoin {
  symbol: string;
  name: string | null;
  notes: string | null;
  categoryIds: number[];
}

// ---- AI analysis of a coin or a group (folio-market-feed-svc, /api/crypto/analysis) ----

export type CryptoSubjectKind = 'COIN' | 'GROUP';
export type CryptoLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface CryptoMetric {
  label: string;
  value: string;
  note: string | null;
}

/** An AI analysis of one coin or group. Every figure is an estimate from the model's training data. */
export interface CryptoAnalysisContent {
  summary: string;
  whatItIs: string | null;
  useCases: string[];
  stats: CryptoMetric[];
  technology: { title: string; detail: string | null }[];
  tokenomics: { summary: string | null; metrics: CryptoMetric[] } | null;
  /** For a group: the coins worth knowing in it. */
  coins: { name: string | null; symbol: string | null; note: string | null }[];
  performance: {
    asOf: string | null;
    returns: { period: string; percent: number | null }[];
    risk: CryptoMetric[];
    notes: string | null;
  } | null;
  drivers: { title: string; effect: 'TAILWIND' | 'HEADWIND' | 'NEUTRAL'; impact: CryptoLevel; detail: string | null }[];
  risks: { title: string; level: CryptoLevel; detail: string | null }[];
  competitors: { name: string; symbol: string | null; comparison: string | null }[];
  developments: { period: string | null; title: string; detail: string | null }[];
  regulation: string | null;
  security: string | null;
  verdict: {
    attractiveness: CryptoLevel;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
    maturity: 'ESTABLISHED' | 'GROWING' | 'SPECULATIVE';
    opportunity: CryptoLevel;
    researchFurther: string[];
    avoid: string[];
    reasoning: string | null;
  } | null;
  notes: string | null;
  /** The parts the prompt asked for beyond the cards; missing in older analyses. */
  sections?: AnalysisSection[];
}

export interface CryptoAnalysis {
  provider: AiProvider;
  model: string;
  /** Null while the analysis is still being written. */
  generatedAt: string | null;
  content: CryptoAnalysisContent;
}

/** What is saved about one coin or group and what is being written now; ask again while pending is not empty. */
export interface CryptoAnalyses {
  kind: CryptoSubjectKind;
  name: string;
  symbol: string | null;
  analyses: CryptoAnalysis[];
  pending: AiProvider[];
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}

/** What identifies the subject of an analysis. */
export interface CryptoSubject {
  kind: CryptoSubjectKind;
  name: string;
  /** The coin's ticker; null for a group. */
  symbol: string | null;
  /** The tickers of the coins kept in a group. */
  symbols: string[];
}
