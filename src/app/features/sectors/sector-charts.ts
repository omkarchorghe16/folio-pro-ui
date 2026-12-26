import { MarketSizePoint, SectorCost, SectorCountry, SectorIndustry, SectorSegment } from '../../core/sectors/sector-research.models';

/** Passes the color-blindness and contrast checks on the dark panel in this order; keep the order. */
const SEGMENT_COLORS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'];

export interface ChartBar {
  label: string;
  value: number;
  /** Length of the bar, 0 to 100, compared with the largest value. */
  size: number;
}

/** One line of the donut's legend: every segment, also those without a slice of their own. */
export interface DonutLegendItem {
  name: string;
  sharePercent: number | null;
  color: string;
}

export interface DonutSlice {
  name: string;
  sharePercent: number;
  color: string;
  /** SVG dash pattern and offset on a circle whose circumference is 100. */
  dash: string;
  offset: number;
}

export function toMarketSizeBars(points: readonly MarketSizePoint[]): (ChartBar & { forecast: boolean })[] {
  const largest = Math.max(0, ...points.map((point) => point.value));
  return points.map((point) => ({
    label: String(point.year),
    value: point.value,
    forecast: point.forecast,
    size: largest ? (point.value / largest) * 100 : 0,
  }));
}

/** Industries with a growth figure, fastest first; a shrinking one has a bar as long as its fall. */
export function toGrowthBars(industries: readonly SectorIndustry[]): ChartBar[] {
  const known = industries
    .filter((industry) => typeof industry.growthPercent === 'number')
    .map((industry) => ({ label: industry.name, value: industry.growthPercent as number }))
    .sort((first, second) => second.value - first.value);
  const largest = Math.max(0, ...known.map((bar) => Math.abs(bar.value)));
  return known.map((bar) => ({ ...bar, size: largest ? (Math.abs(bar.value) / largest) * 100 : 0 }));
}

/** Countries with a share, largest first; bar lengths are the shares themselves. */
export function toCountryBars(countries: readonly SectorCountry[]): ChartBar[] {
  return countries
    .filter((country) => typeof country.sharePercent === 'number')
    .map((country) => ({ label: country.country, value: country.sharePercent as number, size: country.sharePercent as number }))
    .sort((first, second) => second.value - first.value);
}

export function toCostSegments(costs: readonly SectorCost[]): SectorSegment[] {
  return costs.map((cost) => ({ name: cost.item, sharePercent: cost.sharePercent }));
}

/** A segment that can be drawn: one with a share above zero. */
function hasShare(segment: SectorSegment): segment is SectorSegment & { sharePercent: number } {
  return (segment.sharePercent ?? 0) > 0;
}

/** Every segment by name, in the colour of its slice; one that is folded into "Other" takes that slice's colour. */
export function toDonutLegend(segments: readonly SectorSegment[]): DonutLegendItem[] {
  let drawn = 0;
  return segments.map((segment) => ({
    name: segment.name,
    sharePercent: segment.sharePercent,
    color: hasShare(segment) ? SEGMENT_COLORS[Math.min(drawn++, SEGMENT_COLORS.length - 1)] : 'transparent',
  }));
}

/** Slices fill the whole circle in proportion, also when the shares do not add up to 100. */
export function toDonutSlices(segments: readonly SectorSegment[]): DonutSlice[] {
  const shown = foldSmallest(segments.filter(hasShare));
  const total = shown.reduce((sum, segment) => sum + segment.sharePercent, 0);
  let start = 0;
  return shown.map((segment, index) => {
    const length = (segment.sharePercent / total) * 100;
    const slice = {
      name: segment.name,
      sharePercent: segment.sharePercent,
      color: SEGMENT_COLORS[index % SEGMENT_COLORS.length],
      dash: `${length} ${100 - length}`,
      // A quarter turn back, so the first slice starts at the top.
      offset: 25 - start,
    };
    start += length;
    return slice;
  });
}

/** A ninth color would not be tellable apart, so the segments after the seventh become "Other". */
function foldSmallest(segments: (SectorSegment & { sharePercent: number })[]): (SectorSegment & { sharePercent: number })[] {
  const limit = SEGMENT_COLORS.length;
  if (segments.length <= limit) {
    return segments;
  }
  const rest = segments.slice(limit - 1).reduce((sum, segment) => sum + segment.sharePercent, 0);
  return [...segments.slice(0, limit - 1), { name: 'Other', sharePercent: rest }];
}
