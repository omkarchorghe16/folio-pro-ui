import { afterEach, describe, expect, it } from 'vitest';
import { moveWithinGroup, orderSectors, readSectorOrder, saveSectorOrder, sectorOrderKey } from './sector-order';

describe('sector order', () => {
  afterEach(() => localStorage.clear());

  it('follows the saved order and puts unknown sectors after it', () => {
    const sectors = [1, 2, 3, 4].map((id) => ({ id }));

    expect(orderSectors(sectors, [3, 1]).map((sector) => sector.id)).toEqual([3, 1, 2, 4]);
  });

  it('moves within a group and leaves the other sectors in place', () => {
    const group = new Set([1, 3, 5]);

    expect(moveWithinGroup([1, 2, 3, 4, 5], group, 5, 0)).toEqual([5, 2, 1, 4, 3]);
    expect(moveWithinGroup([1, 2, 3, 4, 5], group, 1, 99)).toEqual([3, 2, 5, 4, 1]);
    expect(moveWithinGroup([1, 2, 3], group, 2, 0)).toEqual([1, 2, 3]);
  });

  it('keeps each market apart and ignores a damaged saved value', () => {
    saveSectorOrder('US', [2, 1]);

    expect(readSectorOrder('US')).toEqual([2, 1]);
    expect(readSectorOrder('INDIA')).toEqual([]);

    localStorage.setItem(sectorOrderKey('US'), 'not json');
    expect(readSectorOrder('US')).toEqual([]);
  });
});
