import { AnalysisSection, AiProvider } from '../sectors/sector-research.models';

/** IPOs of folio-market-feed-svc (`/api/ipo`): the US calendar from Finnhub and the India lists from Upstox. */

export type IpoMarket = 'US' | 'India';
export type IpoCurrency = 'USD' | 'INR';

/** One IPO. A value the provider does not give is missing. Dates are ISO days (yyyy-mm-dd). */
export interface IpoListing {
  market: IpoMarket;
  id: string;
  symbol?: string;
  name: string;
  /** US: expected, priced, filed or withdrawn. India: upcoming, open, closed or listed. */
  status: string;
  exchange?: string;
  industry?: string;
  /** India only: regular (mainboard) or sme. */
  issueType?: string;
  /** US: the expected pricing date. India: the day bidding opens. */
  date: string;
  /** India only: the day bidding closes. */
  endDate?: string;
  priceLow?: number;
  priceHigh?: number;
  shares?: number;
  /** Full currency units (USD, or INR converted from crores). */
  offerSize?: number;
  currency: IpoCurrency;
  /** India only: how many times the issue is subscribed. */
  subscription?: number;
  isin?: string;
}

/** Finnhub's profile and latest quote for a US IPO's symbol. */
export interface UsIpoDetail {
  symbol: string;
  name?: string;
  website?: string;
  logo?: string;
  country?: string;
  industry?: string;
  ipoDate?: string;
  /** Millions of USD. */
  marketCapitalization?: number;
  currentPrice?: number;
  change?: number;
  changePercentage?: number;
  previousClose?: number;
}

export interface IndiaIpoTimeline {
  preApplyStartDate?: string;
  applicationStartDate?: string;
  applicationEndDate?: string;
  allotmentStartDate?: string;
  allotmentDate?: string;
  refundInitiationDate?: string;
  listingDate?: string;
}

export interface IndiaIpoRegistrar {
  name?: string;
  email?: string;
  contactName?: string;
  contactNumber?: string;
  website?: string;
}

/** One India IPO with what Upstox gives for it. */
export interface IndiaIpoDetail {
  listing: IpoListing;
  lotSize?: number;
  minimumQuantity?: number;
  faceValue?: number;
  cutOffPrice?: number;
  listingPrice?: number;
  listingExchange?: string;
  dailyStartTime?: string;
  dailyEndTime?: string;
  rhpUrl?: string;
  drhpUrl?: string;
  timeline?: IndiaIpoTimeline;
  registrar?: IndiaIpoRegistrar;
  investors?: { category: string; description?: string }[];
  /** Latest NSE price of a listed IPO. */
  currentPrice?: number;
}

/** An AI analysis of one IPO. Every figure is an estimate from the model's training data. */
export interface IpoAnalysisContent {
  summary: string;
  businessModel: string | null;
  highlights: { label: string; value: string; note: string | null }[];
  useOfProceeds: { purpose: string; sharePercent: number | null; detail: string | null }[];
  strengths: { title: string; detail: string | null }[];
  risks: { title: string; level: 'LOW' | 'MEDIUM' | 'HIGH'; detail: string | null }[];
  peers: { name: string; symbol: string | null; comparison: string | null }[];
  valuation: { assessment: 'ATTRACTIVE' | 'FAIR' | 'EXPENSIVE' | 'UNCLEAR'; reasoning: string | null } | null;
  redFlags: string[];
  checklist: string[];
  verdict: { riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH'; suitedFor: string | null; reasoning: string | null } | null;
  notes: string | null;
  /** The parts the prompt asked for beyond the cards; missing in older analyses. */
  sections?: AnalysisSection[];
}

export interface IpoAnalysis {
  provider: AiProvider;
  model: string;
  /** Null while the analysis is still being written. */
  generatedAt: string | null;
  content: IpoAnalysisContent;
}

/** What is saved about one IPO and what is being written now; ask again while pending is not empty. */
export interface IpoAnalyses {
  market: 'US' | 'INDIA';
  id: string;
  analyses: IpoAnalysis[];
  pending: AiProvider[];
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}
