import { Goal, GoalLink } from '../../../core/portfolio/goals.service';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { FundPosition } from '../mutual-funds/fund-calculations';

/** Something held that can count for a goal. */
export interface GoalAsset extends GoalLink {
  name: string;
  /** Null while its value is not known. */
  value: number | null;
}

export interface GoalProgress {
  value: number;
  /** Percent of the target, above 100 when there is more. */
  percent: number;
  /** 0 when the target is reached. */
  missing: number;
  /** Whole months until the target date; 0 when it is this month or over. */
  monthsLeft: number;
  /** To put aside each month without any growth; null when nothing is missing or no month is left. */
  monthly: number | null;
  /** Linked holdings with a value, largest first. */
  counted: GoalAsset[];
  /** Linked holdings that have no value now: sold, or without a price or quantity. */
  withoutValue: string[];
}

export function linkKey({ kind, reference }: GoalLink): string {
  return `${kind}:${reference.toUpperCase()}`;
}

export function holdingAssets(rows: readonly HoldingRow[]): GoalAsset[] {
  return rows.map(({ holding, currentValue }) => ({
    kind: 'HOLDING',
    reference: holding.symbol.toUpperCase(),
    name: `${holding.symbol} · ${holding.name}`,
    value: currentValue,
  }));
}

/** The direct and the regular plan of a fund count together, because they share the scheme code. */
export function fundAssets(positions: readonly FundPosition[]): GoalAsset[] {
  const bySchemeCode = new Map<string, GoalAsset>();
  for (const { schemeCode, name, currentValue } of positions) {
    const known = bySchemeCode.get(schemeCode);
    const value = currentValue === null ? (known?.value ?? null) : (known?.value ?? 0) + currentValue;
    bySchemeCode.set(schemeCode, { kind: 'FUND', reference: schemeCode.toUpperCase(), name, value });
  }
  return [...bySchemeCode.values()];
}

export function goalProgress(goal: Goal, assets: readonly GoalAsset[], today: Date): GoalProgress {
  const byKey = new Map(assets.map((asset) => [linkKey(asset), asset]));
  const linked = goal.links.map((link) => ({ link, asset: byKey.get(linkKey(link)) }));
  const counted = linked.flatMap(({ asset }) => (asset?.value ? [asset] : [])).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const value = counted.reduce((sum, asset) => sum + (asset.value ?? 0), 0);
  const missing = Math.max(0, goal.targetAmount - value);
  const [year, month] = goal.targetDate.split('-').map(Number);
  const monthsLeft = Math.max(0, (year - today.getFullYear()) * 12 + month - 1 - today.getMonth());
  return {
    value,
    percent: (value / goal.targetAmount) * 100,
    missing,
    monthsLeft,
    monthly: missing && monthsLeft ? missing / monthsLeft : null,
    counted,
    withoutValue: linked.filter(({ asset }) => !asset?.value).map(({ link, asset }) => asset?.name ?? link.reference),
  };
}

export function timeLeftText(monthsLeft: number): string {
  const years = Math.floor(monthsLeft / 12);
  const months = monthsLeft % 12;
  const part = (count: number, name: string): string => (count ? `${count} ${name}${count === 1 ? '' : 's'}` : '');
  return [part(years, 'year'), part(months, 'month')].filter(Boolean).join(' and ') + ' left';
}
