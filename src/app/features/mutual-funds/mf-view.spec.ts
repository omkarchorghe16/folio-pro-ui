import { MfGroup } from '../../core/mutual-funds/mutual-fund.models';
import { allCategoryKeys, crore, inSavedOrder, percent, rupees, trend, viewGroups } from './mf-view';

const category = (key: string, group: string, name: string) => ({ key, group, name, helperText: null, fundCount: 1, aumCrore: null });

const groups: MfGroup[] = [
  {
    name: 'Equity',
    fundCount: 3,
    categories: [
      category('equity-flexi-cap', 'Equity', 'Flexi Cap'),
      category('equity-large-cap', 'Equity', 'Large Cap'),
      category('equity-elss', 'Equity', 'ELSS'),
    ],
  },
  { name: 'Debt', fundCount: 1, categories: [category('debt-liquid', 'Debt', 'Liquid')] },
];

describe('mf-view', () => {
  it('formats amounts the Indian way and shows a dash when missing', () => {
    expect(crore(130000.4)).toBe('₹1,30,000 Cr');
    expect(crore(null)).toBe('—');
    expect(rupees(1000)).toBe('₹1,000');
    expect(percent(12.234)).toBe('12.23%');
    expect(percent(undefined)).toBe('—');
    expect(trend(-1)).toBe('down');
    expect(trend(null)).toBe('');
  });

  it('puts saved keys first and keeps new items after them', () => {
    expect(inSavedOrder(['a', 'b', 'c', 'd'], (item) => item, ['c', 'gone', 'a'])).toEqual(['c', 'a', 'b', 'd']);
    expect(inSavedOrder(['a', 'b'], (item) => item, [])).toEqual(['a', 'b']);
  });

  it('orders categories by the saved order and filters by category or group name', () => {
    const ordered = viewGroups(groups, ['equity-elss', 'equity-flexi-cap'], '');
    expect(ordered[0].categories.map((item) => item.name)).toEqual(['ELSS', 'Flexi Cap', 'Large Cap']);
    expect(allCategoryKeys(ordered)).toEqual(['equity-elss', 'equity-flexi-cap', 'equity-large-cap', 'debt-liquid']);

    expect(viewGroups(groups, [], 'cap').map((view) => view.categories.length)).toEqual([2]);
    expect(viewGroups(groups, [], 'axis', new Set(['equity-elss'])).map((view) => view.categories.map((item) => item.name))).toEqual([
      ['ELSS'],
    ]);
    expect(viewGroups(groups, [], 'debt')[0].categories.map((item) => item.key)).toEqual(['debt-liquid']);
  });
});
