import { AnalysisSection } from '../../../core/sectors/sector-research.models';

export interface CellBar {
  /** Length, 0 to 100, compared with the largest value of the column. */
  size: number;
  isNegative: boolean;
}

/** A number with what surrounds it: a currency before it and a unit after it. */
const FIGURE = /^\s*~?\s*([+\-−]?)\s*(US\$|\$|₹|Rs\.?|INR|USD)?\s*([+\-−]?)([\d,]+(?:\.\d+)?)\s*(.*?)\s*$/i;

/**
 * For each row, the bars of its cells: a column is drawn when at least two of its cells hold a number and every filled cell is
 * a number with the same currency and unit. The first column names the rows, and years are not amounts.
 */
export function columnBars(section: AnalysisSection): (CellBar | null)[][] {
  const bars: (CellBar | null)[][] = section.rows.map((row) => row.cells.map(() => null));
  const width = Math.max(0, ...section.rows.map((row) => row.cells.length));
  for (let column = 1; column < width; column++) {
    const cells = section.rows.map((row) => row.cells[column]?.trim() ?? '');
    const figures = cells.map(toFigure);
    const found = figures.filter((figure) => figure !== null);
    const filled = cells.filter((cell) => cell && !/^(—|-|n\/?a|not available)$/i.test(cell));
    const isAmount =
      found.length > 1 &&
      found.length === filled.length &&
      new Set(found.map((figure) => figure.unit)).size === 1 &&
      !found.every((figure) => figure.unit === '|' && Number.isInteger(figure.value) && figure.value >= 1900 && figure.value <= 2100);
    const largest = Math.max(0, ...found.map((figure) => Math.abs(figure.value)));
    if (isAmount && largest > 0) {
      figures.forEach((figure, row) => {
        if (figure) {
          bars[row][column] = { size: (Math.abs(figure.value) / largest) * 100, isNegative: figure.value < 0 };
        }
      });
    }
  }
  return bars;
}

function toFigure(cell: string): { value: number; unit: string } | null {
  const match = FIGURE.exec(cell);
  if (!match) {
    return null;
  }
  const [, before, currency = '', after, digits, rest] = match;
  // A range such as "10-12" or a second number is not one amount.
  if (/\d/.test(rest)) {
    return null;
  }
  const isNegative = /[-−]/.test(before + after);
  return { value: Number(digits.replaceAll(',', '')) * (isNegative ? -1 : 1), unit: `${currency}|${rest}`.toLowerCase() };
}
