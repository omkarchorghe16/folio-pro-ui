import { Etf, EtfGroup } from '../../core/etf/etf.models';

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
