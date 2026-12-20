import { SectorAnalysisContent } from '../../core/sectors/sector-research.models';

export interface ReportSection {
  /** The id of the element where the section starts. */
  id: string;
  label: string;
}

/** The parts of a report the section menu can jump to, in page order; only those with something to show. */
export function listSections(content: SectorAnalysisContent): ReportSection[] {
  const hasCharts =
    content.marketSize.points.length > 0 ||
    content.segments.length > 0 ||
    content.industries.some((industry) => typeof industry.growthPercent === 'number');
  const hasDrivers =
    content.growthDrivers.length > 0 || content.risks.length > 0 || Object.values(content.swot).some((texts) => texts.length > 0);
  return [
    { id: 'section-overview', label: 'Overview', isShown: true },
    { id: 'section-charts', label: 'Charts', isShown: hasCharts },
    { id: 'section-industries', label: 'Industries', isShown: content.industries.length > 0 },
    { id: 'section-value-chain', label: 'Value chain', isShown: content.valueChain.length > 0 },
    { id: 'section-companies', label: 'Companies', isShown: content.companies.length > 0 },
    { id: 'section-stocks', label: 'All stocks', isShown: !!content.stocks?.length },
    { id: 'section-drivers', label: 'Drivers & SWOT', isShown: hasDrivers },
    { id: 'section-developments', label: 'Developments', isShown: content.developments.length > 0 },
    { id: 'section-competition', label: 'Competition', isShown: !!content.competition },
    { id: 'section-outlook', label: 'Outlook', isShown: !!content.outlook },
  ]
    .filter((section) => section.isShown)
    .map(({ id, label }) => ({ id, label }));
}
