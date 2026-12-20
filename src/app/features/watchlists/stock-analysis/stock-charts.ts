import { SectorSegment } from '../../../core/sectors/sector-research.models';
import { StockAnalysisContent } from '../../../core/watchlists/stock-analysis.models';

export interface ReturnBar {
  period: string;
  percent: number | null;
  /** Length of the bar, 0 to 100, compared with the largest gain or loss. */
  size: number;
}

export function returnBars(returns: readonly { period: string; percent: number | null }[]): ReturnBar[] {
  const largest = Math.max(0, ...returns.map((item) => Math.abs(item.percent ?? 0)));
  return returns.map((item) => ({
    period: item.period,
    percent: item.percent,
    size: largest ? (Math.abs(item.percent ?? 0) / largest) * 100 : 0,
  }));
}

/** The revenue shares that have a figure, for the donut. */
export function revenueShares(segments: StockAnalysisContent['segments']): SectorSegment[] {
  return segments.flatMap((segment) =>
    segment.percent !== null && segment.percent > 0 ? [{ name: segment.name, sharePercent: segment.percent }] : [],
  );
}

const STEPS: Readonly<Record<string, number>> = {
  LOW: 1,
  CHEAP: 1,
  MEDIUM: 2,
  FAIR: 2,
  HIGH: 3,
  EXPENSIVE: 3,
  VERY_HIGH: 4,
};

export interface Gauge {
  label: string;
  level: string;
  /** How many of the steps are filled. */
  filled: number;
  steps: number[];
}

export function verdictGauges(verdict: NonNullable<StockAnalysisContent['verdict']>): Gauge[] {
  const gauge = (label: string, level: string, total: number): Gauge => ({
    label,
    level,
    filled: STEPS[level] ?? 0,
    steps: Array.from({ length: total }, (_, index) => index + 1),
  });
  return [
    gauge('Attractiveness', verdict.attractiveness, 3),
    gauge('Risk', verdict.riskLevel, 4),
    gauge('Valuation', verdict.valuation, 3),
    gauge('Opportunity', verdict.opportunity, 3),
  ];
}
