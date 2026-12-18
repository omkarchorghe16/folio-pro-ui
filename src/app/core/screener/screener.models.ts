import { AiProvider, ResearchMarket } from '../sectors/sector-research.models';

/** The filters of the stock screener; a blank text means "any". Each text is sent to the AI as data. */
export interface ScreenerFilters {
  market: ResearchMarket;
  sector: string;
  industry: string;
  marketCap: string;
  peRatio: string;
  roe: string;
  debtToEquity: string;
  dividendYield: string;
  revenueGrowth: string;
  profitMargin: string;
  /** Free words from the search box. */
  idea: string;
}

/** One company of an AI screen, in step with the backend's ScreenerContent.Stock. A figure the AI did not know is null. */
export interface ScreenerStock {
  symbol: string;
  name: string;
  sector: string;
  industry: string;
  marketCap: string;
  peRatio: number | null;
  roePercent: number | null;
  debtToEquity: number | null;
  dividendYield: number | null;
  reason: string;
}

export interface ScreenerContent {
  summary: string;
  stocks: ScreenerStock[];
  notes: string;
}

/** A screen written by one provider. */
export interface ScreenerResult {
  market: ResearchMarket;
  provider: AiProvider;
  model: string;
  generatedAt: string;
  content: ScreenerContent;
}
