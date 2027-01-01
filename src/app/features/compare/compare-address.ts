import { ParamMap, Params } from '@angular/router';
import { CompareKind, ComparePick } from './compare-source.service';

const KINDS: readonly string[] = ['stock', 'etf', 'fund', 'crypto'] satisfies CompareKind[];
/** Tickers such as BRK.B, M&M or 500325.BO, and the scheme codes of funds. */
const ID = /^[\w.&-]{1,30}$/;
const LONGEST_NAME = 200;

/** The address of the Compare page with this on the first side: what a "Compare with…" button opens. */
export function compareParams({ kind, market, id, name }: Omit<ComparePick, 'ticker'>): Params {
  return { kind, market, id, name };
}

/** What the address asks to compare; null when it names nothing usable. */
export function pickFrom(params: ParamMap): ComparePick | null {
  const kind = params.get('kind');
  const market = params.get('market');
  const id = params.get('id');
  if (!kind || !KINDS.includes(kind) || (market !== 'US' && market !== 'India') || !id || !ID.test(id)) {
    return null;
  }
  return {
    kind: kind as CompareKind,
    market,
    id,
    ticker: kind === 'fund' ? null : id,
    name: params.get('name')?.trim().slice(0, LONGEST_NAME) || id,
  };
}
