import { arrangeLike, moveKey, reorderWithin } from './list-order';

describe('moveKey', () => {
  it('moves a key to the place asked for', () => {
    expect(moveKey(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveKey(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c']);
  });

  it('keeps the place within the list and ignores unknown keys', () => {
    expect(moveKey(['a', 'b'], 'a', 9)).toEqual(['b', 'a']);
    expect(moveKey(['a', 'b'], 'x', 0)).toEqual(['a', 'b']);
  });
});

describe('arrangeLike', () => {
  it('follows the saved ids and puts unnamed items last in their own order', () => {
    const items = [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }];

    expect(arrangeLike(items, ['3', '1'], (item) => item.id).map((item) => item.id)).toEqual(['3', '1', '2', '4']);
  });
});

describe('reorderWithin', () => {
  it('reorders the named keys in their own places and leaves the others', () => {
    expect(reorderWithin(['a', 'x', 'b', 'y', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'x', 'a', 'y', 'b']);
  });
});
