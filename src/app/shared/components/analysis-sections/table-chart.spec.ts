import { describe, expect, it } from 'vitest';
import { columnBars } from './column-bars';
import { tableChart } from './table-chart';

function chartOf(columns: string[], ...rows: string[][]) {
  const section = { title: 'Table', text: '', bullets: [], columns, rows: rows.map((cells) => ({ cells })) };
  return tableChart(section, columnBars(section));
}

describe('tableChart', () => {
  it('draws numbered steps as a chain with every cell', () => {
    const chart = chartOf(['Step', 'What', 'Time'], ['1', 'Sell', '1 month'], ['2', 'Build', '3 months'], ['3', 'Support', '']);

    expect(chart).toMatchObject({ kind: 'steps', isWhole: true });
    expect(chart?.kind === 'steps' && chart.steps[0]).toEqual({ title: 'Sell', facts: [{ label: 'Time', value: '1 month' }] });
  });

  it('draws the returns of two series by period', () => {
    const chart = chartOf(['Period', 'Fund (%)', 'Index (%)'], ['1Y', '12%', '-3%'], ['3Y', '15%', '11%']);

    expect(chart).toMatchObject({
      kind: 'returns',
      isWhole: true,
      series: ['Fund', 'Index'],
      rows: [{ values: [12, -3] }, { values: [15, 11] }],
    });
  });

  it('draws one measure from the largest to the smallest and keeps a table that says more', () => {
    const chart = chartOf(['Client', 'Country', '% of revenue'], ['A', 'India', '10%'], ['B', 'USA', '30%']);

    expect(chart).toMatchObject({ kind: 'figures', isWhole: false, measure: '% of revenue', rows: [{ label: 'B' }, { label: 'A' }] });
  });

  it('keeps years in their order, as columns', () => {
    const chart = chartOf(['Year', 'Revenue'], ['FY24', '$10B'], ['FY25', '$8B'], ['FY26', '$12B']);

    expect(chart).toMatchObject({ kind: 'figures', isWhole: true, isColumns: true, rows: [{ value: 10 }, { value: 8 }, { value: 12 }] });
  });

  it('leaves a table of words as a table', () => {
    expect(chartOf(['Risk', 'Effect'], ['Tariffs', 'Costs rise'], ['Rates', 'Demand falls'])).toBeNull();
  });
});
