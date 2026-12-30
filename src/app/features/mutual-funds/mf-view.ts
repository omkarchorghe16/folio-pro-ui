import { changeTone } from '../../core/format/change-tone';
import { MfCategory, MfFundDetail, MfGroup, MfPlanType, MfShare } from '../../core/mutual-funds/mutual-fund.models';
import { SectorSegment } from '../../core/sectors/sector-research.models';
import { numberLocale } from '../../core/preferences/display-format';

/** Whole numbers, grouped as the person chose in Settings (Indian grouping unless they picked the international one). */
const whole = (value: number): string => new Intl.NumberFormat(numberLocale(true), { maximumFractionDigits: 0 }).format(value);
const decimal = (value: number): string =>
  new Intl.NumberFormat(numberLocale(true), { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);

/** ₹1,30,000 Cr; — when missing. */
export function crore(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `₹${whole(value)} Cr`;
}

/** ₹1,000; — when missing. */
export function rupees(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `₹${decimal(value)}`;
}

/** 12.23%; — when missing. */
export function percent(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${decimal(value)}%`;
}

/** A plain figure such as a ratio; — when missing. */
export function figure(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : decimal(value);
}

/** up, down or empty, for colouring a return. */
export function trend(value: number | null | undefined): string {
  const tone = changeTone(value);
  return tone === 'neutral' ? '' : tone;
}

/** The items in the saved order first (those still there), then the rest in their own order. */
export function inSavedOrder<T>(items: readonly T[], keyOf: (item: T) => string, saved: readonly string[] | undefined): T[] {
  if (!saved?.length) {
    return [...items];
  }
  const place = new Map(saved.map((key, index) => [key, index]));
  const known = items
    .filter((item) => place.has(keyOf(item)))
    .sort((first, second) => place.get(keyOf(first))! - place.get(keyOf(second))!);
  return [...known, ...items.filter((item) => !place.has(keyOf(item)))];
}

/** A group with the categories to list. */
export interface GroupView {
  group: MfGroup;
  categories: MfCategory[];
}

/**
 * The groups to list: categories in the user's order, and for a filter only the categories whose name or group matches,
 * or that hold a fund the search found (`foundKeys`); a group with none is left out.
 */
export function viewGroups(
  groups: readonly MfGroup[],
  categoryOrder: readonly string[],
  query: string,
  foundKeys: ReadonlySet<string> = new Set(),
): GroupView[] {
  const text = query.trim().toLowerCase();
  return groups.flatMap((group) => {
    const categories = inSavedOrder(group.categories, (category) => category.key, categoryOrder);
    if (!text || group.name.toLowerCase().includes(text)) {
      return [{ group, categories }];
    }
    const matching = categories.filter((category) => category.name.toLowerCase().includes(text) || foundKeys.has(category.key));
    return matching.length ? [{ group, categories: matching }] : [];
  });
}

/** Every category key in the order shown, for saving the whole order after one group changed. */
export function allCategoryKeys(views: readonly GroupView[]): string[] {
  return views.flatMap((view) => view.categories.map((category) => category.key));
}

export function toSegments(shares: readonly MfShare[]): SectorSegment[] {
  return shares.map((share) => ({ name: share.name, sharePercent: share.percent }));
}

/** The latest NAV of the plan; null while the fund is not loaded or the catalog has none. The catalog's own NAV is the Direct plan's. */
export function planNav(fund: MfFundDetail | null | undefined, planType: MfPlanType): { nav: number; navDate: string | null } | null {
  const plan = planType === 'DIRECT' ? fund : fund?.plans.find((other) => other.planType?.toUpperCase() === planType);
  return plan?.nav ? { nav: plan.nav, navDate: plan.navDate } : null;
}
