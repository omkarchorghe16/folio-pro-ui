/** Sector research of folio-market-feed-svc (`/api/research`). All figures in an analysis are AI estimates. */

export type ResearchMarket = 'US' | 'INDIA';
/** CLAUDE is paid and for admins only (the backend refuses anyone else). */
export type AiProvider = 'GEMINI' | 'GROQ' | 'CLAUDE';
/** AUTO asks Gemini, then Groq if Gemini gives nothing; for an admin with Claude switched on the backend asks Claude first. */
export type AiProviderChoice = AiProvider | 'AUTO';

/** The free providers, offered to everyone; Claude is added by AiProvidersService for an admin. */
export const AI_PROVIDERS: readonly AiProvider[] = ['GEMINI', 'GROQ'];
export const AI_PROVIDER_NAMES: Readonly<Record<AiProvider, string>> = { GEMINI: 'Gemini', GROQ: 'Groq', CLAUDE: 'Claude' };

export interface ResearchSector {
  id: number;
  name: string;
  description: string | null;
  builtIn: boolean;
  savedProviders: AiProvider[];
  /** When the newest saved analysis was written; null without one. */
  lastGeneratedAt?: string | null;
}

/** An industry inside a sector: listed, added and analysed like a sector. */
export type ResearchIndustry = ResearchSector;

export interface NewResearchSector {
  market: ResearchMarket;
  name: string;
  description: string | null;
}

export interface KeyMetric {
  label: string;
  value: string;
  note: string | null;
}

export interface MarketSizePoint {
  year: number;
  value: number;
  forecast: boolean;
}

export interface SectorSegment {
  name: string;
  /** Null when the AI gave no figure. */
  sharePercent: number | null;
}

export interface SectorIndustry {
  name: string;
  description: string | null;
  growthPercent: number | null;
  outlook: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
}

export interface ValueChainStage {
  stage: string;
  description: string | null;
  players: string[];
}

export interface SectorCompany {
  name: string;
  symbol: string | null;
  role: string | null;
}

export interface SectorPoint {
  title: string;
  detail: string | null;
}

export interface SectorSwot {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

export interface SectorDevelopment {
  period: string | null;
  title: string;
  detail: string | null;
}

/** One stock of a sector or an ETF: its weight there and a few fundamentals, all AI estimates. */
export interface StockRow {
  name: string | null;
  symbol: string | null;
  capSize: 'LARGE' | 'MID' | 'SMALL' | '';
  sector: string | null;
  weightPercent: number | null;
  marketCap: string | null;
  peRatio: string | null;
  returnOnEquity: string | null;
  revenueGrowth: string | null;
  dividendYield: string | null;
}

export interface SectorAnalysisContent {
  summary: string;
  businessModel: string | null;
  keyMetrics: KeyMetric[];
  marketSize: { unit: string | null; points: MarketSizePoint[] };
  segments: SectorSegment[];
  industries: SectorIndustry[];
  valueChain: ValueChainStage[];
  companies: SectorCompany[];
  growthDrivers: SectorPoint[];
  risks: SectorPoint[];
  swot: SectorSwot;
  developments: SectorDevelopment[];
  /** Null when the provider did not write it; older saved analyses have neither. */
  competition: SectorCompetition | null;
  outlook: SectorOutlook | null;
  /** Empty or missing when the provider did not write the table. */
  stocks?: StockRow[];
  /** The parts the prompt asked for beyond the cards, and the news found by the server; missing in older analyses. */
  sections?: AnalysisSection[];
  news?: AnalysisNewsItem[];
}

export type Level = 'LOW' | 'MEDIUM' | 'HIGH';
export type ForceName = 'ENTRY_BARRIERS' | 'SUPPLIER_POWER' | 'BUYER_POWER' | 'SUBSTITUTES' | 'RIVALRY';
export type CompetitorPosition = 'LEADER' | 'CHALLENGER' | 'NICHE' | 'EMERGING';
export type CycleStage = 'EMERGING' | 'GROWING' | 'MATURE' | 'DECLINING';
export type SectorNature = 'CYCLICAL' | 'SECULAR' | 'DEFENSIVE';
export type EconomicCycle = 'EARLY' | 'MID' | 'LATE' | 'UNCLEAR';
export type Effect = 'TAILWIND' | 'HEADWIND' | 'MIXED';
export type OpportunityBucket = 'EARNING_NOW' | 'IN_DEVELOPMENT' | 'SPECULATIVE';

export interface SectorCountry {
  country: string;
  sharePercent: number | null;
  strengths: string | null;
  companies: string[];
  tradePosition: string | null;
}

export interface SectorCost {
  item: string;
  sharePercent: number | null;
  volatility: Level | null;
}

export interface SectorCompetition {
  countries: SectorCountry[];
  resourceControl: { resource: string; controlledBy: string | null; note: string | null }[];
  globalComparison: string | null;
  concentration: string | null;
  fiveForces: { force: ForceName; rating: Level; reason: string | null }[];
  competitors: {
    name: string;
    symbol: string | null;
    position: CompetitorPosition | null;
    marketSharePercent: number | null;
    /** Trailing P/E as the model wrote it; missing in older analyses. */
    peRatio?: string | null;
    businessModel: string | null;
    advantage: string | null;
    positive: string | null;
    negative: string | null;
  }[];
  profitability: { metric: string; typicalRange: string; note: string | null }[];
  costStructure: SectorCost[];
  pricingPower: string | null;
}

export interface SectorOpportunity {
  title: string;
  bucket: OpportunityBucket;
  detail: string | null;
}

export interface SectorRisk {
  risk: string;
  level: Level;
  detail: string | null;
}

export interface SectorOutlook {
  lifeCycle: { stage: CycleStage; nature: SectorNature | null; reason: string | null } | null;
  demandDrivers: { driver: string; direction: Exclude<Effect, 'MIXED'>; impact: Level; detail: string | null }[];
  regulation: { topic: string; effect: Effect; detail: string | null }[];
  regulators: string[];
  opportunities: SectorOpportunity[];
  riskMap: SectorRisk[];
  cyclePosition: { position: EconomicCycle; reason: string | null } | null;
  verdict: {
    attractiveness: Level;
    competitiveIntensity: Level;
    longTermOpportunity: Level;
    biggestDriver: string | null;
    biggestRisk: string | null;
    reasoning: string | null;
  } | null;
}

/** Whether a company and ticker written by the AI agree with the official symbol list. */
export interface TickerCheck {
  /** As the analysis writes them. */
  name: string;
  symbol: string;
  status: 'MATCH' | 'OTHER_COMPANY' | 'NOT_LISTED';
  /** The list's name for the ticker; null when it is not listed. */
  listedName: string | null;
}

export interface SectorAnalysis {
  /** Absent from an older service. */
  tickerChecks?: TickerCheck[];
  provider: AiProvider;
  model: string;
  /** Null while the analysis is still being written. */
  generatedAt: string | null;
  content: SectorAnalysisContent;
}

export interface SectorAnalyses {
  sectorId: number;
  sectorName: string;
  /** Null or absent for the analyses of a sector. */
  industryId?: number | null;
  industryName?: string | null;
  description: string | null;
  market: ResearchMarket;
  analyses: SectorAnalysis[];
  /** Providers writing an analysis now. */
  pending: AiProvider[];
  /** Why the latest request to a provider gave nothing; a saved analysis is unchanged. */
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}

/** The numbers behind an AI analysis of a stock or an ETF, in rated groups (Growth, Valuation, ...). Missing in analyses saved earlier. */
export interface FundamentalsContent {
  asOf: string | null;
  groups: { name: string; rating: 'STRONG' | 'AVERAGE' | 'WEAK' | ''; metrics: { label: string; value: string; note: string | null }[] }[];
  assessment: string | null;
}

/** One part of an AI analysis that the prompt asked for and the fixed cards cannot hold. Missing in analyses saved earlier. */
export interface AnalysisSection {
  title: string;
  text: string;
  bullets: string[];
  columns: string[];
  rows: { cells: string[] }[];
}

/** One news item found by the server: headline, publisher and date, with no link. */
export interface AnalysisNewsItem {
  date: string;
  headline: string;
  publisher: string;
}

/** How big a company or fund is among its kind; empty when the model did not say. */
export type SizeClass = 'LARGE' | 'MID' | 'SMALL' | '';
