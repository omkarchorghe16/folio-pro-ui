import { AnalysisSection } from '../../../core/sectors/sector-research.models';
import { FigureRow } from '../analysis-visuals/figure-bars.component';
import { numberOf } from '../analysis-visuals/figure-text';
import { ReturnRow } from '../analysis-visuals/return-bars.component';
import { CellBar } from './column-bars';

/** What can be drawn from a table of an AI answer. `isWhole` is true when the drawing shows every cell, so the table adds nothing. */
export type TableChart =
  | { kind: 'steps'; isWhole: true; steps: { title: string; facts: { label: string; value: string }[] }[] }
  | { kind: 'returns'; isWhole: boolean; series: string[]; rows: ReturnRow[] }
  | { kind: 'figures'; isWhole: boolean; isColumns: boolean; measure: string; column: number; rows: FigureRow[] };

const STEP_COLUMN = /^(step|stage|phase|#|no\.?)$/i;
const PERIOD = /^(FY|CY|Q[1-4]|H[12]|\d+\s*-?\s*(M|Y|D|W|months?|years?|days?|weeks?)\b|YTD|(19|20)\d\d\b|since|inception)/i;
const PERCENT = /%|percent/i;
/** More bars than this are read more easily in the table. */
const MOST_ROWS = 12;

export function tableChart(section: AnalysisSection, bars: readonly (readonly (CellBar | null)[])[]): TableChart | null {
  const { columns, rows } = section;
  if (STEP_COLUMN.test(columns[0]?.trim() ?? '') && columns.length > 1 && rows.length > 2) {
    return { kind: 'steps', isWhole: true, steps: rows.map((row) => toStep(row.cells, columns)) };
  }
  if (rows.length < 2 || rows.length > MOST_ROWS) {
    return null;
  }
  const drawn = columns.map((_, column) => column).filter((column) => column > 0 && bars.some((row) => row[column]));
  const isPercent = (column: number) => PERCENT.test(columns[column]) || rows.some((row) => PERCENT.test(row.cells[column] ?? ''));
  const labels = rows.map((row) => row.cells[0]?.trim() ?? '');
  const arePeriods = labels.every((label) => PERIOD.test(label));
  const percents = drawn.filter(isPercent);

  if (arePeriods && percents.length > 1 && percents.length < 4) {
    return {
      kind: 'returns',
      isWhole: columns.length === percents.length + 1,
      series: percents.map((column) => withoutUnit(columns[column])),
      rows: rows.map((row, line) => ({ label: labels[line], values: percents.map((column) => numberOf(row.cells[column])) })),
    };
  }
  const column = percents[0] ?? drawn[0];
  if (column === undefined || (!arePeriods && labels.some((label) => !label || /^\d+$/.test(label)))) {
    return null;
  }
  const figures = rows.map((row, line) => ({
    label: labels[line],
    text: row.cells[column]?.trim() || '—',
    value: numberOf(row.cells[column]),
  }));
  return {
    kind: 'figures',
    isWhole: columns.length === 2,
    isColumns: arePeriods && rows.length > 2,
    measure: columns[column],
    column,
    // Years keep their order; names stand from the largest to the smallest.
    rows: arePeriods ? figures : figures.sort((first, second) => (second.value ?? -Infinity) - (first.value ?? -Infinity)),
  };
}

/** "Fund return (%)" as "Fund return": the figures carry the sign. */
function withoutUnit(heading: string): string {
  return heading.replace(/\s*\((%|percent)\)/i, '').trim();
}

/** The first cell is a number, or the name itself with or without one. */
function toStep(cells: string[], columns: string[]): { title: string; facts: { label: string; value: string }[] } {
  const isNumbered = /^(step\s*)?\d+\.?$/i.test(cells[0]?.trim() ?? '');
  const from = isNumbered ? 1 : 0;
  return {
    title: (cells[from] ?? '').replace(/^(step\s*)?\d+[.:)]\s*/i, ''),
    facts: cells
      .map((value, index) => ({ label: columns[index] ?? '', value }))
      .slice(from + 1)
      .filter(({ value }) => value?.trim()),
  };
}
