import { HttpErrorResponse } from '@angular/common/http';
import { WatchlistItem, WatchlistMetricKey } from '../../core/models/wealth.models';
import { FinnhubMarketData } from '../../core/services/finnhub-market-data.service';
import { FmpProfile } from '../../core/services/fmp-profiles.service';
import { profileNumber, profileString } from './profile-values';

/** Research sites for the current page: Yahoo / TV / Finviz / GoogleFin on US, TV / SC / FIN on India. */
export function applyFmpProfile(item: WatchlistItem, profile: FmpProfile): WatchlistItem {
  const rawData = parseRawProfilePayload(profile.rawPayload, profile.symbol);
  const profileValues = Object.fromEntries(Object.entries(profile).filter(([, value]) =>
    value !== null && value !== undefined && value !== ''));
  const profileData = flattenProfileData({ ...rawData, ...profileValues });
  const metricAliases: Partial<Record<WatchlistMetricKey, string[]>> = {
    marketCap: ['marketcap', 'mktcap'],
    changeAmount: ['change'],
    currency: ['currency'],
    exchange: ['exchange', 'exchangeshortname'],
    country: ['country'],
    industry: ['industry'],
    description: ['description'],
    updatedAt: ['updatedat'],
    profileId: ['id'],
    averageVolume: ['averagevolume', 'volavg'],
    beta: ['beta'],
  };
  const metrics: Partial<Record<WatchlistMetricKey, string | number>> = { ...item.metrics };
  for (const [metric, aliases] of Object.entries(metricAliases) as [WatchlistMetricKey, string[]][]) {
    const match = Object.entries(profileData).find(([key]) => aliases.includes(normalizeProfileKey(key)));
    if (match) {
      metrics[metric] = match[1];
    }
  }
  const price = profileNumber(profile.price ?? rawData['price']);
  const changePercentage = profileNumber(profile.changePercentage ?? rawData['changesPercentage'] ?? rawData['changePercentage']);
  const companyName = profileString(profile.companyName ?? rawData['companyName']);
  const sector = profileString(profile.sector ?? rawData['sector']);
  const volume = profileNumber(profile.volume ?? rawData['volume']);
  return {
    ...item,
    symbol: profile.symbol.toUpperCase(),
    name: companyName ?? item.name,
    price: price ?? item.price,
    change: changePercentage ?? item.change,
    sector: sector ?? item.sector,
    volume: volume === undefined ? item.volume : String(volume),
    assetType: profile.etf === true ? 'ETF' : item.assetType,
    metrics,
    profileData,
  };
}

export function parseRawProfilePayload(rawPayload: unknown, symbol: string): Record<string, unknown> {
  if (typeof rawPayload === 'string') {
    try {
      const parsed: unknown = JSON.parse(rawPayload);
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : {};
    } catch (error) {
      console.warn(`[FMP Profiles] Could not parse rawPayload for ${symbol}`, error);
      return {};
    }
  }
  return typeof rawPayload === 'object' && rawPayload !== null && !Array.isArray(rawPayload)
    ? rawPayload as Record<string, unknown>
    : {};
}

export function flattenProfileData(value: Record<string, unknown>, prefix = ''): Record<string, string | number> {
  const data: Record<string, string | number> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'rawPayload' || entry === null || entry === undefined) {
      continue;
    }
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof entry === 'string' || typeof entry === 'number') {
      data[path] = entry;
    } else if (typeof entry === 'boolean') {
      data[path] = entry ? 'Yes' : 'No';
    } else if (typeof entry === 'object' && !Array.isArray(entry)) {
      Object.assign(data, flattenProfileData(entry as Record<string, unknown>, path));
    }
  }
  return data;
}

export function normalizeProfileKey(key: string): string {
  return key.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() ?? '';
}

export function profileMetric(item: WatchlistItem, key: WatchlistMetricKey): string | number | undefined {
  const aliases: Partial<Record<WatchlistMetricKey, string[]>> = {
    marketCap: ['mktcap'],
    averageVolume: ['volavg'],
    analystTarget: ['analysttargetprice'],
    nextEarnings: ['earningsannouncement'],
  };
  const acceptedKeys = [normalizeProfileKey(key), ...(aliases[key] ?? [])];
  const entry = Object.entries(item.profileData ?? {}).find(([profileKey]) =>
    acceptedKeys.includes(normalizeProfileKey(profileKey)));
  return entry?.[1];
}

/**
 * Finnhub's price and ratios replace FMP's saved ones. Market cap and company text from Finnhub only fill empty
 * fields, which keeps FMP's values.
 */
export function withFinnhubData(item: WatchlistItem, data: FinnhubMarketData | undefined): WatchlistItem {
  if (!data) {
    return item;
  }
  const metrics: Partial<Record<WatchlistMetricKey, string | number>> = { ...item.metrics, priceSource: 'Finnhub' };
  const current: Partial<Record<WatchlistMetricKey, number | null | undefined>> = {
    changeAmount: data.change, open: data.open, dayHigh: data.dayHigh, dayLow: data.dayLow,
    previousClose: data.previousClose, peRatio: data.peRatio, eps: data.eps, beta: data.beta,
    week52High: data.week52High, week52Low: data.week52Low,
  };
  const details: Partial<Record<WatchlistMetricKey, string | number | null | undefined>> = {
    marketCap: data.marketCap, exchange: data.exchange, industry: data.industry, website: data.website,
  };
  for (const [key, value] of Object.entries(current) as [WatchlistMetricKey, number | null | undefined][]) {
    if (typeof value === 'number') {
      metrics[key] = value;
    }
  }
  for (const [key, value] of Object.entries(details) as [WatchlistMetricKey, string | number | null | undefined][]) {
    if (value !== null && value !== undefined && value !== '') {
      metrics[key] ??= value;
    }
  }
  return {
    ...item,
    name: data.companyName && (!item.name || item.name === item.symbol) ? data.companyName : item.name,
    price: data.price ?? item.price,
    change: data.changePercentage ?? item.change,
    metrics,
  };
}

export function parseFmpProfiles(result: unknown): FmpProfile[] {
  if (!Array.isArray(result)) {
    throw new Error('The profile service returned an unexpected response. Expected an array of profiles.');
  }
  return result.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null || !('symbol' in entry) || typeof entry.symbol !== 'string') {
      throw new Error(`The profile service returned an invalid profile at position ${index + 1}.`);
    }
    return entry as FmpProfile;
  });
}

export function fmpProfileErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return error instanceof Error ? error.message : 'Unable to load FMP profiles.';
  }
  switch (error.status) {
    case 0: return 'Could not reach the FMP profile service. Check the backend on port 8082.';
    case 400: return 'The profile request contains an invalid or unsupported symbol. Only US-exchange symbols are supported.';
    case 404: return 'The profile service did not find a profile for one or more requested symbols.';
    case 429: return 'The FMP daily request quota has been exhausted. Try again after the quota resets.';
    case 502: return 'The profile backend could not retrieve data from FMP. Try again later.';
    case 503: return 'The FMP profile service is not configured on the backend.';
    default: return `Unable to load FMP profiles (HTTP ${error.status}).`;
  }
}

export function usSymbols(items: readonly WatchlistItem[]): string[] {
  return [...new Set(items
    .map((item) => item.symbol.trim().toUpperCase())
    .filter((symbol) => symbol && !/(\.NS|\.BO)$/i.test(symbol)))];
}
