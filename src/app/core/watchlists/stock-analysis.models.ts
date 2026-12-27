import { AiProvider, AnalysisNewsItem, AnalysisSection, FundamentalsContent, SizeClass } from '../sectors/sector-research.models';
import { WatchlistMarket } from '../portfolio/wealth.models';

export interface StockMetric {
  label: string;
  value: string;
  note: string | null;
}

/** An AI analysis of one company's stock (folio-market-feed-svc StockAnalysisContent); figures are estimates. */
/** Work ordered and not yet delivered, in US$ billion for a US stock and ₹ crore for an Indian one. */
export interface StockOrderBook {
  amount: number | null;
  asOf: string;
  history: { period: string; amount: number | null }[];
  /** The order book over a year's revenue. */
  yearsOfRevenue: number | null;
  /** The order book over the market value. */
  percentOfMarketValue: number | null;
  note: string;
}

export interface StockAnalysisContent {
  orderBook?: StockOrderBook | null;
  summary: string;
  business: string | null;
  keyFacts: StockMetric[];
  /** Missing in an analysis saved before fundamentals existed. */
  fundamentals?: FundamentalsContent | null;
  segments: { name: string; percent: number | null }[];
  performance: {
    asOf: string | null;
    returns: { period: string; percent: number | null }[];
    risk: StockMetric[];
    notes: string | null;
  } | null;
  strengths: string[];
  weaknesses: string[];
  drivers: { title: string; effect: 'TAILWIND' | 'HEADWIND' | 'NEUTRAL'; impact: 'LOW' | 'MEDIUM' | 'HIGH'; detail: string | null }[];
  risks: { title: string; level: 'LOW' | 'MEDIUM' | 'HIGH'; detail: string | null }[];
  /** Small and mid-sized companies come first; everything optional is missing in older analyses. */
  peers: {
    name: string;
    symbol: string | null;
    scale?: SizeClass;
    marketCap?: string | null;
    /** The narrow business it shares with the company. */
    niche?: string | null;
    /** Trailing P/E as the model wrote it: a number, "Loss-making" or "Not available". */
    peRatio?: string | null;
    comparison: string | null;
  }[];
  valuation: string | null;
  outlook: string | null;
  verdict: {
    attractiveness: 'HIGH' | 'MEDIUM' | 'LOW';
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
    valuation: 'CHEAP' | 'FAIR' | 'EXPENSIVE';
    opportunity: 'HIGH' | 'MEDIUM' | 'LOW';
    researchFurther: string[];
    watch: string[];
    reasoning: string | null;
  } | null;
  notes: string | null;
  /** The parts the prompt asked for beyond the cards above, and the news found by the server; missing in older analyses. */
  sections?: AnalysisSection[];
  news?: AnalysisNewsItem[];
}

/** One saved analysis; generatedAt is when the prompt last ran for this stock and provider. */
export interface StockAnalysis {
  provider: AiProvider;
  model: string;
  /** Null while the analysis is still being written. */
  generatedAt: string | null;
  content: StockAnalysisContent;
}

/** What is saved about one stock and what is being written now; ask again while pending is not empty. */
export interface StockAnalyses {
  market: string;
  symbol: string;
  analyses: StockAnalysis[];
  pending: AiProvider[];
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}

/** The watchlist row the analysis is about; the country comes from the market. */
export interface StockSubject {
  market: WatchlistMarket;
  symbol: string;
  name: string | null;
  sector: string | null;
  industry: string | null;
  /** Names of the watchlists that hold it, a hint of its niche for the peers. */
  watchlists: string | null;
}
