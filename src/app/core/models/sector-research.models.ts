/** Sector research of folio-market-feed-svc (`/api/research`). All figures in an analysis are AI estimates. */

export type ResearchMarket = 'US' | 'INDIA';
export type AiProvider = 'GEMINI' | 'GROQ';
/** AUTO asks Gemini, then Groq if Gemini gives nothing. */
export type AiProviderChoice = AiProvider | 'AUTO';

export const AI_PROVIDERS: readonly AiProvider[] = ['GEMINI', 'GROQ'];
export const AI_PROVIDER_NAMES: Readonly<Record<AiProvider, string>> = { GEMINI: 'Gemini', GROQ: 'Groq' };

export interface ResearchSector {
  id: number;
  name: string;
  description: string | null;
  builtIn: boolean;
  savedProviders: AiProvider[];
}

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
  sharePercent: number;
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
}

export interface SectorAnalysis {
  provider: AiProvider;
  model: string;
  generatedAt: string;
  content: SectorAnalysisContent;
}

export interface SectorAnalyses {
  sectorId: number;
  sectorName: string;
  description: string | null;
  market: ResearchMarket;
  analyses: SectorAnalysis[];
  /** Providers writing an analysis now. */
  pending: AiProvider[];
  /** Why the latest request to a provider gave nothing; a saved analysis is unchanged. */
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}
