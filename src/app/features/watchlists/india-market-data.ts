import { WatchlistItem, WatchlistMetricKey } from '../../core/models/wealth.models';
import { TapetideProfilePayload } from '../../core/services/tapetide-profile.service';
import { UpstoxFundamentals } from '../../core/services/upstox-fundamentals.service';
import { UpstoxQuote } from '../../core/services/upstox-quotes.service';
import { formatIndiaDate, formatIndiaTime, indiaApiSymbol, profileNumber, profileString, timestamp } from './profile-values';

/** Upstox fundamentals fields shown on the India page, with the names listed in "Fundamentals as of". */
const UPSTOX_RATIOS = [
  { field: 'peRatio', label: 'P/E' },
  { field: 'priceToBook', label: 'P/B' },
  { field: 'roe', label: 'ROE' },
  { field: 'roa', label: 'ROA' },
  { field: 'roce', label: 'ROCE' },
] as const;
/** Tapetide reports money in ₹ crore; 1 crore = 10,000,000 rupees. */
const RUPEES_PER_CRORE = 1e7;

/** A row filled from a Tapetide profile, with the times of its price and of the saved profile (ms). */
export interface TapetideRow {
  item: WatchlistItem;
  priceTime?: number;
  savedTime?: number;
}

/**
 * Maps a Tapetide profile (with ratings and peers) onto a watchlist row. `savedAt` is when folio-market-feed-svc
 * saved it; it dates the fundamentals and stands in for the price time when the payload has none.
 */
export function mapTapetideProfile(item: WatchlistItem, payload: TapetideProfilePayload,
                                   savedAt?: string): TapetideRow {
  const data = payload.data ?? {};
  const company = data.company ?? {};
  const fundamentals = data.fundamentals ?? {};
  const priceMetrics = data.price_metrics ?? {};
  const quote = data.quote ?? {};
  const quarterly = data.quarterly_growth ?? {};
  const growth = data.growth_metrics ?? {};
  const unified = data.unified_growth_rates ?? {};
  const ratings = payload.ratings?.data ?? {};
  const peers = payload.peers?.data ?? {};
  const selfPeer = peers.rows?.find((row) => row.is_self)
    ?? peers.rows?.find((row) => row.symbol?.toUpperCase() === indiaApiSymbol(item.symbol));

  const num = (...values: unknown[]): number | undefined => {
    for (const value of values) {
      const parsed = profileNumber(typeof value === 'string' ? value.replace('%', '') : value);
      if (parsed !== undefined) {
        return parsed;
      }
    }
    return undefined;
  };
  const text = (...values: unknown[]): string | undefined =>
    values.map((value) => profileString(value)).find((value) => value !== undefined);
  const crore = (value: unknown): number | undefined => {
    const amount = num(value);
    return amount === undefined ? undefined : amount * RUPEES_PER_CRORE;
  };
  const yesNo = (value: boolean | null | undefined): string | undefined =>
    value === true ? 'Yes' : value === false ? 'No' : undefined;
  const ratingsSummary = ratings.total_ratings
    ? `${ratings.buy ?? 0} Buy / ${ratings.hold ?? 0} Hold / ${ratings.sell ?? 0} Sell`
    : undefined;

  const mapped: Partial<Record<WatchlistMetricKey, string | number | undefined>> = {
    // Market data
    open: num(quote.open),
    previousClose: num(quote.prev_close),
    dayHigh: num(quote.high),
    dayLow: num(quote.low),
    changeAmount: num(quote.change),
    marketCap: crore(fundamentals.market_cap ?? priceMetrics.market_cap),
    // Fundamentals
    peRatio: num(fundamentals.stock_pe, priceMetrics.pe_ttm),
    eps: num(fundamentals.eps, priceMetrics.eps_ttm),
    priceToBook: num(fundamentals.price_to_book, priceMetrics.pb),
    dividendYield: num(fundamentals.dividend_yield),
    roe: num(fundamentals.roe),
    roa: num(selfPeer?.roa),
    debtToEquity: num(fundamentals.debt_to_equity),
    revenueGrowth: num(fundamentals.revenue_growth_1y, unified['revenue_growth']?.['1Y']),
    earningsGrowth: num(unified['net_income_growth']?.['1Y']),
    // Technical
    week52High: num(fundamentals.high_52w, priceMetrics.high_52w),
    week52Low: num(fundamentals.low_52w, priceMetrics.low_52w),
    rsi14: num(fundamentals.day_rsi14),
    // Profile
    currency: 'INR',
    country: 'India',
    exchange: text(company.exchange),
    industry: text(company.industry),
    description: text(company.about),
    updatedAt: text(quote.updated_at, priceMetrics.as_of, company.updated_at),
    isin: text(company.isin),
    website: text(company.website),
    ceo: text(company.ceo)?.replace(/\s+/g, ' '),
    fullTimeEmployees: num(company.employees),
    ipoDate: text(company.listing_date),
    activelyTrading: yesNo(company.is_active),
    // India market
    nseSymbol: text(company.nse_symbol, company.symbol),
    bseCode: text(company.bse_code),
    basicIndustry: text(company.basic_industry),
    macroSector: text(company.macro_sector),
    marketCapCategory: text(fundamentals.company_classification),
    fnoListed: yesNo(company.is_fno),
    faceValue: num(company.face_value),
    bookValue: num(fundamentals.book_value, priceMetrics.book_value),
    sharesOutstanding: num(priceMetrics.shares_outstanding),
    promoterHolding: num(selfPeer?.promoter_holding),
    roce: num(fundamentals.roce),
    salesTtm: crore(selfPeer?.sales_ttm),
    netProfitTtm: crore(selfPeer?.net_profit_ttm),
    peerMedianPE: num(peers.median?.pe),
    // India growth
    latestQuarter: text(quarterly.latest_quarter),
    salesGrowthQoQ: num(quarterly.sales_qoq),
    salesGrowthYoY: num(quarterly.sales_yoy),
    profitGrowthQoQ: num(quarterly.net_profit_qoq),
    profitGrowthYoY: num(quarterly.net_profit_yoy, fundamentals.yoy_quarterly_profit_growth),
    salesCagr3y: num(growth['Compounded Sales Growth']?.['3 Years']),
    salesCagr5y: num(growth['Compounded Sales Growth']?.['5 Years']),
    profitCagr3y: num(growth['Compounded Profit Growth']?.['3 Years']),
    profitCagr5y: num(growth['Compounded Profit Growth']?.['5 Years']),
    roe3y: num(growth['Return on Equity']?.['3 Years']),
    priceCagr1y: num(growth['Stock Price CAGR']?.['1 Year']),
    priceCagr3y: num(growth['Stock Price CAGR']?.['3 Years']),
    priceCagr5y: num(growth['Stock Price CAGR']?.['5 Years']),
    // India analysts
    analystRatings: ratingsSummary,
    analystBuyPercent: num(ratings.percent_buy),
    analystCount: num(ratings.total_ratings),
    pros: company.pros?.length ? company.pros.join(' • ') : undefined,
    cons: company.cons?.length ? company.cons.join(' • ') : undefined,
  };
  const metrics: Partial<Record<WatchlistMetricKey, string | number>> = { ...item.metrics };
  for (const [key, value] of Object.entries(mapped) as [WatchlistMetricKey, string | number | undefined][]) {
    if (value !== undefined) {
      metrics[key] = value;
    }
  }

  const price = num(quote.price, priceMetrics.price);
  const volume = num(quote.volume, fundamentals.volume);
  const priceTime = timestamp(quote.updated_at) ?? timestamp(priceMetrics.as_of) ?? timestamp(savedAt);
  if (price !== undefined) {
    metrics.priceSource = 'Tapetide';
    if (priceTime !== undefined) {
      metrics.priceAsOf = formatIndiaTime(priceTime);
    }
  }
  const savedTime = timestamp(savedAt);
  if (savedTime !== undefined) {
    metrics.fundamentalsAsOf = formatIndiaDate(savedTime);
  }
  const stockType = text(company.stock_type);
  const row: WatchlistItem = {
    ...item,
    name: text(company.name, company.display_name) ?? item.name,
    price: price ?? item.price,
    change: num(quote.change_pct) ?? item.change,
    sector: text(company.sector) ?? item.sector,
    assetType: stockType ? stockType.charAt(0) + stockType.slice(1).toLowerCase() : item.assetType,
    volume: volume === undefined ? item.volume : String(volume),
    metrics,
    // Marks the row as loaded and feeds the description dialog.
    profileData: { description: text(company.about) ?? '' },
  };
  return { item: row, priceTime: price === undefined ? undefined : priceTime, savedTime };
}

/**
 * Puts the Upstox price, change, open/high/low, previous close and volume on the row when the quote is newer than
 * the Tapetide price shown (or there is none). Upstox has no fundamentals, so nothing else changes.
 */
export function withNewestIndiaPrice(item: WatchlistItem, quote: UpstoxQuote | undefined,
                                     tapetideTime: number | undefined): WatchlistItem {
  const price = profileNumber(quote?.lastPrice);
  if (!quote || price === undefined) {
    return item;
  }
  const quoteTime = timestamp(quote.quoteTimestamp) ?? timestamp(quote.updatedDate);
  if (tapetideTime !== undefined && (quoteTime === undefined || quoteTime <= tapetideTime)) {
    return item;
  }
  const netChange = profileNumber(quote.netChange);
  const previousClose = netChange === undefined ? undefined : price - netChange;
  const metrics: Partial<Record<WatchlistMetricKey, string | number>> = { ...item.metrics, priceSource: 'Upstox' };
  const values: Partial<Record<WatchlistMetricKey, number | string | undefined>> = {
    open: profileNumber(quote.open),
    dayHigh: profileNumber(quote.high),
    dayLow: profileNumber(quote.low),
    previousClose,
    changeAmount: netChange,
    priceAsOf: quoteTime === undefined ? undefined : formatIndiaTime(quoteTime),
  };
  for (const [key, value] of Object.entries(values) as [WatchlistMetricKey, number | string | undefined][]) {
    if (value !== undefined) {
      metrics[key] = value;
    }
  }
  const volume = profileNumber(quote.volume);
  return {
    ...item,
    name: item.name || (profileString(quote.name) ?? item.name),
    price,
    change: netChange !== undefined && previousClose ? (netChange / previousClose) * 100 : item.change,
    volume: volume === undefined ? item.volume : String(volume),
    metrics,
  };
}

/**
 * Merges Upstox ratios over the row's fundamentals when they are newer than the Tapetide profile (or there is none).
 * Fields Upstox does not provide keep their Tapetide values; industry and description are only filled when empty.
 */
export function withUpstoxFundamentals(item: WatchlistItem, fundamentals: UpstoxFundamentals | undefined,
                                       tapetideTime: number | undefined): WatchlistItem {
  const upstoxTime = timestamp(fundamentals?.updatedDate);
  if (!fundamentals || upstoxTime === undefined || (tapetideTime !== undefined && upstoxTime <= tapetideTime)) {
    return item;
  }
  const metrics: Partial<Record<WatchlistMetricKey, string | number>> = { ...item.metrics };
  const provided: string[] = [];
  for (const { field, label } of UPSTOX_RATIOS) {
    const value = profileNumber(fundamentals[field]);
    if (value !== undefined) {
      metrics[field] = value;
      provided.push(label);
    }
  }
  const industry = profileString(fundamentals.sector);
  const description = profileString(fundamentals.companyProfile);
  metrics.industry ??= industry;
  metrics.description ??= description;
  if (provided.length) {
    const upstoxPart = `${formatIndiaDate(upstoxTime)} Upstox (${provided.join(', ')})`;
    metrics.fundamentalsAsOf = tapetideTime === undefined
      ? upstoxPart
      : `${upstoxPart}; ${formatIndiaDate(tapetideTime)} Tapetide`;
  }
  return {
    ...item,
    metrics,
    profileData: item.profileData?.['description'] || !description
      ? item.profileData
      : { ...item.profileData, description },
  };
}
