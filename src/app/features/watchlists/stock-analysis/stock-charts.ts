import { SectorSegment } from '../../../core/sectors/sector-research.models';
import { StockAnalysisContent } from '../../../core/watchlists/stock-analysis.models';

/** The revenue shares for the donut; one without a figure keeps its name in the legend. */
export function revenueShares(segments: StockAnalysisContent['segments']): SectorSegment[] {
  return segments.map((segment) => ({ name: segment.name, sharePercent: segment.percent }));
}
