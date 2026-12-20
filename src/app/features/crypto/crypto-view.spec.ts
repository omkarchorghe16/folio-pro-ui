import { CryptoCoin, CryptoGroup } from '../../core/crypto/crypto.models';
import { matchesCoin, viewGroups } from './crypto-view';

const coins = new Map<number, CryptoCoin>([
  [1, { id: 1, symbol: 'BTC', name: 'Bitcoin', favorite: false }],
  [2, { id: 2, symbol: 'ETH', name: 'Ethereum', favorite: false }],
  [3, { id: 3, symbol: 'UNI', name: 'Uniswap', favorite: false }],
]);
const groups: CryptoGroup[] = [
  { id: 10, name: 'Layer 1', sortOrder: 1, coinIds: [1, 2], favorite: false },
  { id: 11, name: 'DeFi', sortOrder: 2, coinIds: [2, 3], favorite: false },
];

describe('crypto view', () => {
  it('matches a coin by symbol or name', () => {
    expect(matchesCoin(coins.get(1)!, 'btc')).toBe(true);
    expect(matchesCoin(coins.get(1)!, 'bitco')).toBe(true);
    expect(matchesCoin(coins.get(1)!, 'eth')).toBe(false);
    expect(matchesCoin(coins.get(1)!, '  ')).toBe(true);
  });

  it('shows every group with all its coins when nothing is typed', () => {
    expect(viewGroups(groups, coins, '').map((view) => view.coins.map((coin) => coin.symbol))).toEqual([
      ['BTC', 'ETH'],
      ['ETH', 'UNI'],
    ]);
  });

  it('shows all coins of a group whose name matches, else only matching coins, and drops empty groups', () => {
    expect(viewGroups(groups, coins, 'defi').map((view) => view.coins.length)).toEqual([2]);
    const eth = viewGroups(groups, coins, 'eth');
    expect(eth.map((view) => view.group.name)).toEqual(['Layer 1', 'DeFi']);
    expect(eth.map((view) => view.coins.map((coin) => coin.symbol))).toEqual([['ETH'], ['ETH']]);
    expect(viewGroups(groups, coins, 'uni').map((view) => view.group.name)).toEqual(['DeFi']);
  });
});
