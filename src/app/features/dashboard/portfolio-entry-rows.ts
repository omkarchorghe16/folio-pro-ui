/** The rows of the "Update portfolio" dialog and the rules for changing, checking and saving them. */
import {
  PortfolioAssetType,
  PortfolioEntry,
  PortfolioMonth,
  PortfolioMonthRequest,
  PortfolioSubAssetType,
} from '../../core/portfolio/portfolio-entries.models';
import { parseDecimal } from './dashboard-format';

const MAX_INTEGER_DIGITS = 13;
const MAX_FRACTION_DIGITS = 2;

export type AmountField = 'invested' | 'value';
export type RowField = 'name' | AmountField;

/** One asset type or sub asset type as typed; both amounts blank means not held. */
export interface AmountRow {
  code: string;
  name: string;
  /** Name in the database; empty for one that is not saved yet. */
  savedName: string;
  /** Hidden ones keep the amounts of past months but are not filled in again. */
  hidden: boolean;
  savedHidden: boolean;
  /** Hidden with its amounts cleared by the delete icon; takes effect with the next save. */
  deleted: boolean;
  invested: string;
  value: string;
}

/** An asset type with its many sub asset types. Its amounts are its own or the sum of the sub asset types. */
export interface AssetRow extends AmountRow {
  subs: AmountRow[];
}

export interface Amounts {
  invested: string;
  value: string;
}

/** The first thing that stops a save, and the field to put right. */
export interface RowProblem {
  message: string;
  code: string;
  field: RowField;
}

/** The client picks the code, so that a repeated save does not add the row twice. */
export function newRow(prefix: 'CUSTOM' | 'SUB'): AmountRow {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const digits = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return {
    code: `${prefix}_${digits}`,
    name: '',
    savedName: '',
    hidden: false,
    savedHidden: false,
    deleted: false,
    invested: '',
    value: '',
  };
}

/** The dialog's rows for a loaded month. */
export function toRows(month: PortfolioMonth): AssetRow[] {
  const entriesByCode = new Map(month.entries.map((entry) => [entry.subAssetType ?? entry.assetType, entry]));
  const toRow = (code: string, name: string, hidden: boolean): AmountRow => {
    const entry = entriesByCode.get(code);
    return {
      code,
      name,
      savedName: name,
      hidden,
      savedHidden: hidden,
      deleted: false,
      invested: entry ? String(entry.investedAmount) : '',
      value: entry ? String(entry.currentValue) : '',
    };
  };
  return month.assetTypes.map(({ assetType, name, hidden }) => ({
    ...toRow(assetType, name, hidden),
    subs: month.subAssetTypes.filter((sub) => sub.assetType === assetType).map((sub) => toRow(sub.subAssetType, sub.name, sub.hidden)),
  }));
}

/** Every asset type and sub asset type in one list, top to bottom. */
export function allRows(rows: readonly AssetRow[]): AmountRow[] {
  return rows.flatMap((row) => [row, ...row.subs]);
}

export function amountsByCode(rows: readonly AssetRow[]): Map<string, Amounts> {
  return new Map(allRows(rows).map((row) => [row.code, { invested: row.invested, value: row.value }]));
}

export function parseAmount(text: string): number | null {
  return parseDecimal(text, MAX_INTEGER_DIGITS, MAX_FRACTION_DIGITS);
}

export function isBlank(row: AmountRow): boolean {
  return !row.invested.trim() && !row.value.trim();
}

export function addUp(rows: readonly AmountRow[]): { invested: number; value: number } {
  return {
    invested: rows.reduce((sum, row) => sum + (parseAmount(row.invested) ?? 0), 0),
    value: rows.reduce((sum, row) => sum + (parseAmount(row.value) ?? 0), 0),
  };
}

/** STOCKS, ETFS and MUTUAL_FUNDS whose total the user changed to another amount; these can also be valued from holdings. */
export function retypedHeldTypes(rows: readonly AssetRow[], loaded: readonly AssetRow[]): string[] {
  const total = (row: AssetRow | undefined): string => {
    if (!row || (isBlank(row) && row.subs.every(isBlank))) {
      return '';
    }
    const { invested, value } = addUp(isBlank(row) ? row.subs : [row]);
    return `${invested}/${value}`;
  };
  return ['STOCKS', 'ETFS', 'MUTUAL_FUNDS'].filter((code) => {
    const now = total(rows.find((row) => row.code === code));
    return now !== '' && now !== total(loaded.find((row) => row.code === code));
  });
}

/** Whether the amounts shown are the total of the sub asset types. */
export function isSummed(row: AssetRow): boolean {
  return isBlank(row) && row.subs.some((sub) => !isBlank(sub));
}

/** Deleted, or hidden in the database and without amounts; one loaded with amounts stays listed while they are retyped. */
export function isTuckedAway(row: AmountRow, loaded: Amounts | undefined): boolean {
  if (row.deleted) {
    return true;
  }
  return row.hidden && row.savedHidden && isBlank(row) && !loaded?.invested && !loaded?.value;
}

export function setField(rows: readonly AssetRow[], code: string, field: RowField, text: string): AssetRow[] {
  const update = <T extends AmountRow>(row: T): T => (row.code === code ? { ...row, [field]: text } : row);
  return rows.map((row) => ({ ...update(row), subs: row.subs.map(update) }));
}

export function replaceRow(rows: readonly AssetRow[], changed: AssetRow): AssetRow[] {
  return rows.map((row) => (row.code === changed.code ? changed : row));
}

/** Amounts the asset type has of its own move to the new sub asset type, so that nothing is lost or counted twice. */
export function withNewSubAsset(row: AssetRow, sub: AmountRow): AssetRow {
  return { ...row, invested: '', value: '', subs: [...row.subs, { ...sub, invested: row.invested, value: row.value }] };
}

/** Only for one that is not saved yet. The last amounts go back to the asset type. */
export function withoutSubAsset(row: AssetRow, sub: AmountRow): AssetRow {
  const subs = row.subs.filter((other) => other.code !== sub.code);
  const takesBack = isBlank(row) && subs.every(isBlank);
  return { ...row, subs, ...(takesBack ? { invested: sub.invested, value: sub.value } : {}) };
}

/** A saved row is hidden and loses its amounts with the next save. */
export function deleteSavedRow(rows: readonly AssetRow[], code: string): AssetRow[] {
  const clear = <T extends AmountRow>(row: T): T => ({ ...row, invested: '', value: '' });
  const remove = <T extends AmountRow>(row: T): T => ({ ...clear(row), name: row.savedName, hidden: true, deleted: true });
  return rows.map((row) =>
    row.code === code
      ? // Sub asset types that were never saved go with it.
        { ...remove(row), subs: row.subs.filter((sub) => sub.savedName).map(clear) }
      : { ...row, subs: row.subs.map((sub) => (sub.code === code ? remove(sub) : sub)) },
  );
}

/**
 * Hides or shows a row; an asset type takes its sub asset types with it. Amounts of a saved month stay. In a month
 * that is not saved yet they are only suggestions, so hiding clears them and showing brings them back. Showing also
 * undoes a delete that is not saved yet.
 */
export function toggleHiddenRow(
  rows: readonly AssetRow[],
  item: AmountRow,
  monthIsSaved: boolean,
  loaded: ReadonlyMap<string, Amounts>,
): AssetRow[] {
  const hidden = !item.hidden;
  const toggle = <T extends AmountRow>(row: T): T => ({ ...row, hidden, deleted: false });
  const withAmounts = <T extends AmountRow>(row: T, isAffected: boolean): T => {
    if (!isAffected || (monthIsSaved && !item.deleted)) {
      return row;
    }
    return { ...row, ...(hidden ? { invested: '', value: '' } : loaded.get(row.code)) };
  };
  return rows.map((row) => {
    const isRow = row.code === item.code;
    const changed = withAmounts(isRow ? toggle(row) : row, isRow);
    return {
      ...changed,
      subs: row.subs.map((sub) => {
        const isSub = sub.code === item.code;
        return withAmounts(isSub ? toggle(sub) : sub, isSub || (isRow && !sub.deleted && (item.deleted || !sub.hidden)));
      }),
    };
  });
}

/** Empty when the name is fine. An untouched new row is ignored when saving. */
export function nameError(rows: readonly AssetRow[], row: AmountRow): string {
  const assetRow = rows.find((candidate) => candidate.code === row.code);
  const parent = rows.find((candidate) => candidate.subs.some((sub) => sub.code === row.code));
  const kind = parent ? 'sub asset type' : 'asset type';
  const name = normalizedName(row);
  if (!name) {
    const isUsed = row.savedName || !isBlank(row) || assetRow?.subs.some((sub) => normalizedName(sub) || !isBlank(sub));
    return isUsed ? `Every ${kind} needs a name.` : '';
  }
  const siblings: readonly AmountRow[] = parent ? parent.subs : rows;
  return siblings.some((other) => other.code !== row.code && normalizedName(other) === name)
    ? `There is more than one ${kind} named ${row.name.trim()}${parent ? ` in ${parent.name.trim()}` : ''}` +
        `${siblings.some((other) => other.hidden && normalizedName(other) === name) ? ' (one is hidden)' : ''}.`
    : '';
}

/** An asset type may have its own amounts or amounts of sub asset types, not both. */
export function hasBothAmounts(rows: readonly AssetRow[], row: AmountRow): boolean {
  const assetRow = rows.find((candidate) => candidate.code === row.code);
  return !!assetRow && !isBlank(assetRow) && assetRow.subs.some((sub) => !isBlank(sub));
}

/** Names first, then doubled amounts, then amounts that are not numbers. */
export function findProblem(rows: readonly AssetRow[]): RowProblem | null {
  const every = allRows(rows);
  const misnamed = every.find((row) => nameError(rows, row));
  if (misnamed) {
    return { message: nameError(rows, misnamed), code: misnamed.code, field: 'name' };
  }
  const doubled = rows.find((row) => hasBothAmounts(rows, row));
  if (doubled) {
    return {
      message: `${doubled.name} has amounts of its own and of its sub asset types. Clear one of them.`,
      code: doubled.code,
      field: 'invested',
    };
  }
  const invalid = every.find((row) => !isBlank(row) && (parseAmount(row.invested) === null || parseAmount(row.value) === null));
  if (invalid) {
    return {
      message: `${invalid.name}: enter both amounts as numbers of 0 or more, with at most two decimals.`,
      code: invalid.code,
      field: parseAmount(invalid.invested) === null ? 'invested' : 'value',
    };
  }
  return null;
}

/** The request for the rows as typed. Call only when findProblem found nothing. */
export function toSaveRequest(rows: readonly AssetRow[]): PortfolioMonthRequest {
  const assetTypes: PortfolioAssetType[] = rows
    .filter(isChanged)
    .map((row) => ({ assetType: row.code, name: row.name.trim(), hidden: row.hidden }));
  const subAssetTypes: PortfolioSubAssetType[] = rows.flatMap((row) =>
    row.subs.filter(isChanged).map((sub) => ({ subAssetType: sub.code, assetType: row.code, name: sub.name.trim(), hidden: sub.hidden })),
  );
  const entries: PortfolioEntry[] = rows.flatMap((row) => [
    ...toAmounts(row).map((amounts) => ({ assetType: row.code, ...amounts })),
    ...row.subs.flatMap((sub) => toAmounts(sub).map((amounts) => ({ assetType: row.code, subAssetType: sub.code, ...amounts }))),
  ]);
  return { entries, assetTypes, subAssetTypes };
}

/** No amounts for a blank row, else one. */
function toAmounts(row: AmountRow): { investedAmount: number; currentValue: number }[] {
  const investedAmount = parseAmount(row.invested);
  const currentValue = parseAmount(row.value);
  return investedAmount === null || currentValue === null ? [] : [{ investedAmount, currentValue }];
}

function isChanged(row: AmountRow): boolean {
  return row.name.trim() !== row.savedName || row.hidden !== row.savedHidden;
}

function normalizedName(row: AmountRow): string {
  return row.name.trim().toLowerCase();
}
