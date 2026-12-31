import { AnalysisSection, AiProvider } from '../sectors/sector-research.models';

// ---- Catalog (folio-market-feed-svc, /api/mutual-funds; synced from Groww into the mf_* tables) ----
// Amounts are in crores of rupees; returns, ratios and weights in percent. Any value can be null.

export interface MfCategory {
  /** A stable slug such as equity-flexi-cap. */
  key: string;
  group: string;
  name: string;
  helperText: string | null;
  fundCount: number;
  aumCrore: number | null;
}

/** Equity, Debt, Hybrid, Commodities or Other, with its categories. */
export interface MfGroup {
  name: string;
  fundCount: number;
  categories: MfCategory[];
}

export interface MfGroups {
  groups: MfGroup[];
  fundCount: number;
  /** The latest NAV date in the catalog. */
  dataAsOf: string | null;
}

/** One fund in a list (its Direct Growth plan). */
export interface MfFundRow {
  schemeCode: string;
  name: string;
  fundName: string | null;
  amcCode: string;
  amcName: string;
  categoryKey: string;
  categoryName: string;
  groupName: string;
  aumCrore: number | null;
  expenseRatio: number | null;
  return1y: number | null;
  return3y: number | null;
  return5y: number | null;
  risk: string | null;
  riskRating: number | null;
  rating: number | null;
  nav: number | null;
  navDate: string | null;
  logoUrl: string | null;
}

export interface MfFundPage {
  funds: MfFundRow[];
  page: number;
  size: number;
  total: number;
}

export type MfSortKey = 'AUM' | 'RETURN_1Y' | 'RETURN_3Y' | 'RETURN_5Y' | 'EXPENSE_RATIO' | 'NAME';

export interface MfFundQuery {
  category?: string | null;
  q?: string;
  amc?: string | null;
  codes?: string[];
  sort?: MfSortKey;
  ascending?: boolean;
  page?: number;
  size?: number;
}

export interface MfAmc {
  code: string;
  name: string;
  aumCrore: number | null;
  rank: number | null;
  fundCount: number;
}

export interface MfShare {
  name: string;
  percent: number;
}

export interface MfFundDetail {
  schemeCode: string;
  slug: string | null;
  name: string;
  fundName: string | null;
  isin: string | null;
  planType: string | null;
  schemeType: string | null;
  amc: {
    code: string;
    name: string;
    aumCrore: number | null;
    rank: number | null;
    launchDate: string | null;
    website: string | null;
    description: string | null;
    fundCount: number;
  };
  category: {
    key: string;
    group: string;
    name: string;
    helperText: string | null;
    description: string | null;
    taxImpact: string | null;
  };
  nav: number | null;
  navDate: string | null;
  aumCrore: number | null;
  expenseRatio: number | null;
  portfolioTurnover: number | null;
  benchmark: string | null;
  benchmarkName: string | null;
  risk: string | null;
  riskRating: number | null;
  rating: number | null;
  launchDate: string | null;
  exitLoad: string | null;
  minLumpsum: number | null;
  minSip: number | null;
  lockIn: string | null;
  description: string | null;
  availableForInvestment: boolean;
  closed: boolean;
  returns: {
    return1d: number | null;
    return1w: number | null;
    return1m: number | null;
    return3m: number | null;
    return6m: number | null;
    return1y: number | null;
    return3y: number | null;
    return5y: number | null;
    return10y: number | null;
    sinceLaunch: number | null;
    categoryReturn1y: number | null;
    categoryReturn3y: number | null;
    categoryReturn5y: number | null;
    sharpeRatio: number | null;
    sortinoRatio: number | null;
    alpha: number | null;
    beta: number | null;
    standardDeviation: number | null;
    rank1y: number | null;
    rank3y: number | null;
    rank5y: number | null;
    rankCount1y: number | null;
    rankCount3y: number | null;
    rankCount5y: number | null;
  };
  managers: { name: string; education: string | null; experience: string | null; since: string | null }[];
  plans: {
    planType: string | null;
    schemeType: string | null;
    schemeCode: string;
    nav: number | null;
    navDate: string | null;
    expenseRatio: number | null;
    return1y: number | null;
    return3y: number | null;
    return5y: number | null;
    sinceLaunch: number | null;
    availableForInvestment: boolean;
  }[];
  holdings: {
    companyName: string;
    sectorName: string | null;
    instrumentName: string | null;
    assetClass: string;
    rating: string | null;
    weightPercent: number | null;
    marketValueCrore: number | null;
    /** What the whole company is worth on NSE; null when it is not a share, not listed or not recognised by its name. */
    companyMarketCapCrore?: number | null;
  }[];
  sectorAllocation: MfShare[];
  assetAllocation: MfShare[];
  portfolioDate: string | null;
  /** When the fund's details were last read from Groww; null before the first detail sync. */
  detailSyncedAt: string | null;
}

export type MfSyncState = 'RUNNING' | 'DONE' | 'RATE_LIMITED' | 'FAILED' | 'INTERRUPTED';

export interface MfSyncStatus {
  running: boolean;
  /** Set while Groww's 429 pause lasts: no sync can start before then. */
  pausedUntil: string | null;
  message: string;
  fundCount: number;
  fundsWithDetails: number;
  lastRun: {
    id: number;
    status: MfSyncState;
    withDetails: boolean;
    forced: boolean;
    startedAt: string;
    finishedAt: string | null;
    fundsListed: number;
    detailsFetched: number;
    detailsSkipped: number;
    detailsFailed: number;
  } | null;
}

// ---- Favorites and order (folio-portfolio-api, /api/v1/users/{id}/mutual-fund-…) ----

export interface MfPreferences {
  favoriteFunds: string[];
  favoriteCategories: string[];
  /** Category keys from the top down; empty for the default order. */
  categoryOrder: string[];
  /** Per category key, scheme codes from the top down. */
  fundOrders: Record<string, string[]>;
}

// ---- Purchases (folio-portfolio-api, /api/v1/users/{id}/mutual-fund-purchases) ----

/** A Regular plan pays a distributor, so its NAV is lower than the Direct plan's. */
export type MfPlanType = 'DIRECT' | 'REGULAR';

/** A SIP invests the same amount every month. */
export type MfInvestmentType = 'SIP' | 'LUMP_SUM';

/** What can be changed about an entry; all of it is replaced. Dates are yyyy-MM-dd, amounts rupees, null is not known. */
export interface MfPurchaseChangeRequest {
  planType: MfPlanType;
  investmentType: MfInvestmentType | null;
  /** Day of the lump sum, or of the first SIP instalment. */
  purchaseDate: string | null;
  /** For a SIP the total up to totalsDate; null when it is worked out from the instalments. */
  amount: number | null;
  units: number | null;
  /** Per month. */
  sipAmount: number | null;
  /** Null while the SIP runs. */
  sipEndDate: string | null;
  /** Up to when a SIP's amount and units count. Later instalments come on top. */
  totalsDate: string | null;
}

export interface MfPurchaseRequest extends MfPurchaseChangeRequest {
  /** The fund's code in the catalog, for either plan. */
  schemeCode: string;
  fundName: string;
}

/** One lump sum or SIP in a fund. The backend leaves out what is not known. */
export interface MfPurchase extends Partial<MfPurchaseChangeRequest> {
  id: number;
  userId: number;
  schemeCode: string;
  fundName: string;
  planType: MfPlanType;
}

/** What can be changed about a sale. The date is yyyy-MM-dd, the amount what was received in rupees. */
export interface MfSaleChangeRequest {
  saleDate: string;
  units: number;
  amount: number;
}

export interface MfSaleRequest extends MfSaleChangeRequest {
  schemeCode: string;
  fundName: string;
  planType: MfPlanType;
}

/** Units that were sold. The purchases they came from stay as they were. */
export interface MfSale extends MfSaleRequest {
  id: number;
  userId: number;
}

/** One monthly purchase of a SIP, bought at the NAV of its day or of the next working day. */
export interface MfInstalment {
  date: string;
  navDate: string;
  nav: number;
  amount: number;
  units: number;
}

export interface MfInstalmentQuery {
  schemeCode: string;
  planType: MfPlanType;
  amount: number;
  startDate: string;
  /** Today when null. */
  endDate: string | null;
}

// ---- AI analysis of a category or a fund (folio-market-feed-svc, /api/mutual-funds/analysis) ----

export type MfSubjectKind = 'CATEGORY' | 'FUND';
export type MfLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface MfMetric {
  label: string;
  value: string;
  note: string | null;
}
export interface MfFundNote {
  name: string;
  amc: string | null;
  note: string | null;
}

/** An AI analysis. Figures it gives itself are estimates; the facts in its prompt came from the catalog. */
export interface MfAnalysisContent {
  summary: string;
  whatItIs: string | null;
  keyFacts: MfMetric[];
  /** For a category: the funds worth knowing in it. */
  funds: MfFundNote[];
  portfolio: string | null;
  performance: { asOf: string | null; summary: string | null; risk: MfMetric[] } | null;
  drivers: { title: string; effect: 'TAILWIND' | 'HEADWIND' | 'NEUTRAL'; impact: MfLevel; detail: string | null }[];
  risks: { title: string; level: MfLevel; detail: string | null }[];
  alternatives: MfFundNote[];
  suitability: string | null;
  taxation: string | null;
  verdict: {
    attractiveness: MfLevel;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
    cost: MfLevel;
    opportunity: MfLevel;
    researchFurther: string[];
    avoid: string[];
    reasoning: string | null;
  } | null;
  notes: string | null;
  /** The parts the prompt asked for beyond the cards; missing in older analyses. */
  sections?: AnalysisSection[];
}

export interface MfAnalysis {
  provider: AiProvider;
  model: string;
  /** Null while the analysis is still being written. */
  generatedAt: string | null;
  content: MfAnalysisContent;
}

/** What is saved about one category or fund and what is being written now; ask again while pending is not empty. */
export interface MfAnalyses {
  kind: MfSubjectKind;
  key: string;
  name: string;
  analyses: MfAnalysis[];
  pending: AiProvider[];
  failures: { provider: AiProvider; message: string }[];
  providers: { provider: AiProvider; configured: boolean }[];
}
