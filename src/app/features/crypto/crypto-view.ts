import { CryptoCoin, CryptoGroup } from '../../core/models/crypto.models';

/** A group with the coins of it to show. */
export interface CryptoGroupView {
  group: CryptoGroup;
  coins: CryptoCoin[];
}

export function matchesCoin(coin: CryptoCoin, query: string): boolean {
  const text = query.trim().toLowerCase();
  return !text || coin.symbol.toLowerCase().includes(text) || (coin.name ?? '').toLowerCase().includes(text);
}

/**
 * The groups to list for what is typed in the filter. With nothing typed: every group with all its coins. Otherwise a
 * group whose own name matches shows all its coins, any other group only the coins that match, and a group with none
 * is left out.
 */
export function viewGroups(
  groups: readonly CryptoGroup[], coinById: ReadonlyMap<number, CryptoCoin>, query: string,
): CryptoGroupView[] {
  const text = query.trim().toLowerCase();
  return groups.flatMap((group) => {
    const all = group.coinIds.flatMap((id) => coinById.get(id) ?? []);
    if (!text || group.name.toLowerCase().includes(text)) {
      return [{ group, coins: all }];
    }
    const coins = all.filter((coin) => matchesCoin(coin, text));
    return coins.length ? [{ group, coins }] : [];
  });
}
