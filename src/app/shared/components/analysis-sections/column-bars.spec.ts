import { columnBars } from './column-bars';

function section(...rows: string[][]) {
  return { title: 'T', text: '', bullets: [], columns: [], rows: rows.map((cells) => ({ cells })) };
}

describe('columnBars', () => {
  it('draws a column of figures with one unit, longest for the largest and marked when negative', () => {
    const bars = columnBars(section(['A', '$40 bn'], ['B', '-$10 bn'], ['C', '—']));
    expect(bars.map((row) => row[1])).toEqual([{ size: 100, isNegative: false }, { size: 25, isNegative: true }, null]);
  });

  it('leaves names, mixed units, ranges, years, words and a single figure alone', () => {
    for (const rows of [
      [
        ['1', 'x'],
        ['2', 'y'],
      ],
      [
        ['A', '4 bn'],
        ['B', '900 m'],
      ],
      [
        ['A', '10-12%'],
        ['B', '8%'],
      ],
      [
        ['A', '2024'],
        ['B', '2025'],
      ],
      [
        ['A', '12%'],
        ['B', 'high'],
      ],
      [
        ['A', '12%'],
        ['B', ''],
      ],
    ]) {
      expect(
        columnBars(section(...rows))
          .flat()
          .filter(Boolean),
      ).toEqual([]);
    }
  });
});
