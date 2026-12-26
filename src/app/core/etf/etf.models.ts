import { AiProvider, AnalysisNewsItem, AnalysisSection, FundamentalsContent, SizeClass, StockRow } from '../sectors/sector-research.models';

/** The ETF page's markets; the same two as the IPO page. */
export type EtfMarket = 'US' | 'India';

/** A group is an ETF type (Large cap, Index, Hybrid…) or a sector (Banking, IT…). */
export type EtfGroupKind = 'TYPE' | 'SECTOR';

export interface EtfGroup {
  id: number;
  kind: EtfGroupKind;
  name: string;
  description?: string | null;
  sortOrder: number;
  /** The ETFs in the group, in the user's order. */
  etfIds: number[];
  /** Whether the current user marked the group as a favorite. */
  favorite: boolean;
}

export interface Etf {
  id: number;
  symbol: string;
  name?: string | null;
  notes?: string | null;
  favorite: boolean;
}

/** Types come before sectors, each kind in its own order. */
export interface EtfCatalog {
  market: string;
  categories: EtfGroup[];
  etfs: Etf[];
}

export interface NewEtf {
  symbol: string;
  name: string | null;
  notes: string | null;
  categoryIds: number[];
}

export interface NewEtfGroup {
  kind: EtfGroupKind;
  name: string;
  description: string | null;
}

/** What an import did; it only adds. */
export interface EtfImportResult {
  market: string;
  categoriesAdded: number;
  etfsAdded: number;
  membershipsAdded: number;
  rowsSkipped: number;
}

// ---- AI analysis of an ETF type (folio-market-feed-svc, /api/etf-types) ----

export type EtfLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface EtfMetric {
  label: string;
  value: string;
  note: string | null;
}
export interface EtfShare {
  name: string;
  sharePercent: number | null;
  note: string | null;
}

/**
 * An AI analysis of one ETF type. Every figure is an estimate from the model's training data. The sections from
 * howItWorks on are written only by a provider with enough free quota (Gemini), so they are empty or null without it.
 */
export interface EtfTypeAnalysisContent {
  summary: string;
  usedFor: string[];
  boundaries: string | null;
  categoryStats: EtfMetric[];
  composition: EtfShare[];
  topHoldings: { name: string; symbol: string | null; weightPercent: number | null; note: string | null }[];
  howItWorks: { title: string; detail: string | null }[];
  structure: string | null;
  indices: { name: string; provider: string | null; constituents: string | null; weighting: string | null; note: string | null }[];
  countries: EtfShare[];
  developments: { period: string | null; title: string; detail: string | null }[];
  calendarYears: { year: number; percent: number | null }[];
  lifeCycle: {
    stage: 'EMERGING' | 'GROWING' | 'MATURE' | 'DECLINING' | 'NOT_APPLICABLE';
    nature: 'CYCLICAL' | 'SECULAR' | 'DEFENSIVE' | 'HEDGE' | 'MIXED';
    reasoning: string | null;
  } | null;
  drivers: { title: string; effect: 'TAILWIND' | 'HEADWIND' | 'NEUTRAL'; impact: EtfLevel; detail: string | null }[];
  issuers: EtfShare[];
  performance: {
    asOf: string | null;
    returns: { period: string; categoryPercent: number | null; benchmarkPercent: number | null }[];
    risk: EtfMetric[];
    notes: string | null;
  } | null;
  costs: { expenseRatio: string | null; tracking: string | null; liquidity: string | null; hiddenCosts: string[] } | null;
  tax: { summary: string | null; crossBorder: string | null } | null;
  valuation: { assessment: 'CHEAP' | 'FAIR' | 'EXPENSIVE' | 'UNCLEAR'; metrics: EtfMetric[]; reasoning: string | null } | null;
  comparisons: { name: string; comparison: string | null }[];
  portfolioRole: string | null;
  risks: { title: string; level: EtfLevel; detail: string | null }[];
  etfs: {
    name: string | null;
    symbol: string | null;
    issuer: string | null;
    expenseRatio: string | null;
    aum: string | null;
    note: string | null;
  }[];
  bestEtfs: { name: string | null; symbol: string | null; reason: string | null }[];
  worstEtfs: { name: string | null; symbol: string | null; reason: string | null }[];
  fundAlternatives: { name: string; provider: string | null; note: string | null }[];
  verdict: {
    attractiveness: EtfLevel;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
    diversification: 'WELL_DIVERSIFIED' | 'CONCENTRATED' | 'NOT_APPLICABLE';
    productQuality: 'STRONG' | 'AVERAGE' | 'WEAK';
    opportunity: EtfLevel;
    researchFurther: string[];
    avoid: string[];
    reasoning: string | null;
  } | null;
  sources: string[];
  notes: string | null;
  /** Empty or missing when the provider did not write the table, or the type holds no companies. */
  stocks?: StockRow[];
  /** The parts the prompt asked for beyond the cards; missing in older analyses. */
  sections?: AnalysisSection[];
}

export interface EtfTypeAnalysis {
  provider: AiProvider;
  model: string;
  /** Null while the analysis is still being written. */
  generatedAt: string | null;
  content: EtfTypeAnalysisContent;
}

/** What is saved about one ETF type and what is being written now; ask again while pending is not empty. */
export interface EtfTypeAnalyses {
  market: string;
  name: string;
  analyses: EtfTypeAnalysis[];
  pending: AiProvider[];
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}

// ---- AI analysis of a single ETF (folio-market-feed-svc, /api/etfs/{us|india}/analysis) ----

/** An AI analysis of one ETF. Every figure is an estimate from the model's training data. */
export interface EtfAnalysisContent {
  summary: string;
  objective: string | null;
  keyFacts: EtfMetric[];
  /** The weighted-average numbers of what the fund holds; missing in an analysis saved before they existed. */
  fundamentals?: FundamentalsContent | null;
  holdings: { name: string | null; symbol: string | null; weightPercent: number | null }[];
  sectors: { name: string; percent: number | null }[];
  performance: {
    asOf: string | null;
    returns: { period: string; percent: number | null }[];
    risk: EtfMetric[];
    notes: string | null;
  } | null;
  drivers: { title: string; effect: 'TAILWIND' | 'HEADWIND' | 'NEUTRAL'; impact: EtfLevel; detail: string | null }[];
  risks: { title: string; level: EtfLevel; detail: string | null }[];
  /** Small and mid-sized ETFs come first; scale (by assets under management) and aum are missing in older analyses. */
  alternatives: { name: string; symbol: string | null; scale?: SizeClass; aum?: string | null; comparison: string | null }[];
  suitability: string | null;
  taxation: string | null;
  verdict: {
    attractiveness: EtfLevel;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
    cost: EtfLevel;
    opportunity: EtfLevel;
    researchFurther: string[];
    avoid: string[];
    reasoning: string | null;
  } | null;
  notes: string | null;
  /** Empty or missing when the provider did not write the table. */
  stocks?: StockRow[];
  /** The parts the prompt asked for beyond the cards, and the news found by the server; missing in older analyses. */
  sections?: AnalysisSection[];
  news?: AnalysisNewsItem[];
}

export interface EtfAnalysis {
  provider: AiProvider;
  model: string;
  /** Null while the analysis is still being written. */
  generatedAt: string | null;
  content: EtfAnalysisContent;
}

/** What is saved about one ETF and what is being written now; ask again while pending is not empty. */
export interface EtfAnalyses {
  market: string;
  symbol: string;
  analyses: EtfAnalysis[];
  pending: AiProvider[];
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}

/** What identifies the ETF of an analysis; name and types are only shown to the provider. */
export interface EtfSubject {
  market: EtfMarket;
  symbol: string;
  name: string | null;
  /** Names of the user's ETF types the ETF is in. */
  types: string[];
}
