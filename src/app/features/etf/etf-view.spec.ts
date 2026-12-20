import { Etf, EtfGroup } from '../../core/etf/etf.models';
import { moveKey, placeForKey } from '../../shared/utils/list-order';
import { matchesEtf, viewGroups } from './etf-view';

const etf = (id: number, symbol: string, name: string): Etf => ({ id, symbol, name, favorite: false });
const group = (id: number, name: string, etfIds: number[]): EtfGroup => ({
  id,
  kind: 'TYPE',
  name,
  sortOrder: id,
  etfIds,
  favorite: false,
});

describe('etf-view', () => {
  const etfs = new Map(
    [etf(1, 'NIFTYBEES', 'Nippon Nifty 50'), etf(2, 'GOLDBEES', 'Nippon Gold'), etf(3, 'BANKBEES', 'Nippon Bank')].map((item) => [
      item.id,
      item,
    ]),
  );
  const groups = [group(10, 'Large cap', [1, 3]), group(11, 'Commodity', [2]), group(12, 'Hybrid', [])];

  it('lists every group with all its ETFs when nothing is typed', () => {
    expect(viewGroups(groups, etfs, ' ').map((view) => [view.group.name, view.etfs.map((item) => item.id)])).toEqual([
      ['Large cap', [1, 3]],
      ['Commodity', [2]],
      ['Hybrid', []],
    ]);
  });

  it('keeps only the ETFs that match, in groups that have one', () => {
    expect(viewGroups(groups, etfs, 'bank').map((view) => [view.group.name, view.etfs.map((item) => item.id)])).toEqual([
      ['Large cap', [3]],
    ]);
    expect(matchesEtf(etf(9, 'SPY', 'SPDR S&P 500'), 'spdr')).toBe(true);
    expect(matchesEtf({ id: 9, symbol: 'SPY', favorite: false }, 'x')).toBe(false);
  });

  it('shows all ETFs of a group whose name matches, even an empty group', () => {
    expect(viewGroups(groups, etfs, 'large').map((view) => view.etfs.length)).toEqual([2]);
    expect(viewGroups(groups, etfs, 'hyb').map((view) => view.group.name)).toEqual(['Hybrid']);
  });

  it('moves an item within the ends and ignores one that is not in the list', () => {
    expect(moveKey([1, 2, 3], 1, 2)).toEqual([2, 3, 1]);
    expect(moveKey([1, 2, 3], 3, -5)).toEqual([3, 1, 2]);
    expect(moveKey([1, 2, 3], 2, 99)).toEqual([1, 3, 2]);
    expect(moveKey([1, 2], 9, 0)).toEqual([1, 2]);
  });

  it('maps the keys that move a row', () => {
    expect(placeForKey('ArrowUp', 2, 5)).toBe(1);
    expect(placeForKey('ArrowDown', 2, 5)).toBe(3);
    expect(placeForKey('Home', 2, 5)).toBe(0);
    expect(placeForKey('End', 2, 5)).toBe(4);
    expect(placeForKey('Enter', 2, 5)).toBeUndefined();
  });
});
