import { SectorAnalysisContent, SectorOutlook } from '../../core/sectors/sector-research.models';

export interface ReportSection {
  /** The id of the element where the section starts. */
  id: string;
  label: string;
}

/** Whether the outlook holds more than the verdict, which is shown at the top of the report. */
export function hasOutlookParts(outlook: SectorOutlook): boolean {
  return (
    !!outlook.lifeCycle ||
    !!outlook.cyclePosition ||
    [outlook.demandDrivers, outlook.regulation, outlook.opportunities, outlook.riskMap].some((list) => list.length > 0)
  );
}

/** The parts of a report the section menu can jump to, in page order; only those with something to show. */
export function listSections(content: SectorAnalysisContent): ReportSection[] {
  const hasCharts =
    content.marketSize.points.length > 0 ||
    content.segments.length > 0 ||
    content.industries.some((industry) => typeof industry.growthPercent === 'number');
  return [
    { id: 'section-overview', label: 'Overview', isShown: true },
    { id: 'section-verdict', label: 'Verdict', isShown: !!content.outlook?.verdict },
    { id: 'section-charts', label: 'Charts', isShown: hasCharts },
    { id: 'section-industries', label: 'Industries', isShown: content.industries.length > 0 },
    { id: 'section-value-chain', label: 'Value chain', isShown: content.valueChain.length > 0 },
    { id: 'section-companies', label: 'Companies', isShown: content.companies.length > 0 },
    { id: 'section-competition', label: 'Competition', isShown: !!content.competition },
    { id: 'section-swot', label: 'SWOT', isShown: Object.values(content.swot).some((texts) => texts.length > 0) },
    { id: 'section-outlook', label: 'Outlook', isShown: !!content.outlook && hasOutlookParts(content.outlook) },
    { id: 'section-drivers', label: 'Drivers & risks', isShown: content.growthDrivers.length > 0 || content.risks.length > 0 },
    { id: 'section-developments', label: 'Developments', isShown: content.developments.length > 0 },
    { id: 'section-stocks', label: 'All stocks', isShown: !!content.stocks?.length },
  ]
    .filter((section) => section.isShown)
    .map(({ id, label }) => ({ id, label }));
}
