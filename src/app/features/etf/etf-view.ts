import { Etf, EtfGroup } from '../../core/models/etf.models';

/** A group with the ETFs of it to show. */
export interface GroupView {
  group: EtfGroup;
  etfs: Etf[];
}

export function matchesEtf(etf: Etf, query: string): boolean {
  const text = query.trim().toLowerCase();
  return !text || etf.symbol.toLowerCase().includes(text) || (etf.name ?? '').toLowerCase().includes(text);
}

/**
 * The groups to list for what is typed in the filter. With nothing typed: every group with all its ETFs. Otherwise a
 * group whose own name matches shows all its ETFs, any other group only the ETFs that match, and a group with none is left out.
 */
export function viewGroups(groups: readonly EtfGroup[], etfById: ReadonlyMap<number, Etf>, query: string): GroupView[] {
  const text = query.trim().toLowerCase();
  return groups.flatMap((group) => {
    const all = group.etfIds.flatMap((id) => etfById.get(id) ?? []);
    if (!text || group.name.toLowerCase().includes(text)) {
      return [{ group, etfs: all }];
    }
    const etfs = all.filter((etf) => matchesEtf(etf, text));
    return etfs.length ? [{ group, etfs }] : [];
  });
}

/** The ids with one moved to another place, limited to the ends. */
export function moveItem<T>(items: readonly T[], item: T, place: number): T[] {
  if (!items.includes(item)) {
    return [...items];
  }
  const rest = items.filter((other) => other !== item);
  rest.splice(Math.max(0, Math.min(place, rest.length)), 0, item);
  return rest;
}

/** The place a key moves a row to, or undefined for a key that does not move it. */
export function placeForKey(key: string, place: number, length: number): number | undefined {
  return ({ ArrowUp: place - 1, ArrowDown: place + 1, Home: 0, End: length - 1 } as Record<string, number>)[key];
}

/** "Large cap" ↔ "TYPE": the heading and words for each kind of group. */
export const KIND_LABELS = {
  TYPE: { heading: 'ETF types', one: 'type' },
  SECTOR: { heading: 'Sectors', one: 'sector' },
} as const;
