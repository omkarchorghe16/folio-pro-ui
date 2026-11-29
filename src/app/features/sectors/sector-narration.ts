import {
  SectorAnalysisContent, SectorCompetition, SectorOutlook, TickerCheck,
} from '../../core/models/sector-research.models';
import {
  BUCKET_NAMES, CYCLE_NAMES, FORCE_NAMES, LEVELS, LEVEL_NAMES, NATURE_NAMES, POSITION_NAMES, STAGE_NAMES,
} from './sector-labels';
import { findTickerCheck, tickerVerdict } from './ticker-badge.component';

/** Browsers may stop in the middle of a long text, so it is spoken in pieces no longer than this. */
export const MAX_CHUNK_LENGTH = 220;
const EFFECT_WORDS = { TAILWIND: 'tailwind', HEADWIND: 'headwind', MIXED: 'mixed effect' } as const;
const OUTLOOK_WORDS = { POSITIVE: 'positive', NEUTRAL: 'neutral', NEGATIVE: 'negative' } as const;

type Part = string | null | undefined;

/**
 * What is read aloud: the text and tables of an analysis, in page order. Charts and the value chain diagram are left
 * out.
 */
export function toNarration(
  sectorName: string, content: SectorAnalysisContent, tickerChecks: readonly TickerCheck[] = [],
): string[] {
  const warningFor = (name: string, symbol: string | null) => {
    const check = findTickerCheck(tickerChecks, name, symbol ?? '');
    return check && check.status !== 'MATCH' && `Ticker warning: ${tickerVerdict(check)}`;
  };
  const lines = [
    sentence(`${sectorName} analysis. These are AI-generated estimates and can be wrong`),
    ...section('Overview', [content.summary]),
    ...section('How it makes money', [content.businessModel]),
    ...section('Key figures', content.keyMetrics.map((metric) => join(`${metric.label}: ${metric.value}`, metric.note))),
    ...section('Industries in this sector', content.industries.map((industry) =>
      join(industry.name, industry.description, `Outlook: ${OUTLOOK_WORDS[industry.outlook]}`))),
    ...section('Leading companies', content.companies.map((company) =>
      join(company.name, company.symbol && `Ticker ${company.symbol}`, warningFor(company.name, company.symbol),
        company.role))),
    ...section('Growth drivers', content.growthDrivers.map((point) => join(point.title, point.detail))),
    ...section('Risks', content.risks.map((point) => join(point.title, point.detail))),
    ...section('Strengths', content.swot.strengths),
    ...section('Weaknesses', content.swot.weaknesses),
    ...section('Opportunities for the sector', content.swot.opportunities),
    ...section('Threats', content.swot.threats),
    ...section('Policy and developments', content.developments.map((event) =>
      join(event.period, event.title, event.detail))),
    ...(content.competition ? narrateCompetition(content.competition, warningFor) : []),
    ...(content.outlook ? narrateOutlook(content.outlook) : []),
  ];
  return lines.flatMap(toChunks);
}

function narrateCompetition(
  data: SectorCompetition, warningFor: (name: string, symbol: string | null) => string | false | undefined,
): string[] {
  return [
    ...section('Global landscape', [data.globalComparison, ...data.countries.map((country) => join(
      country.country,
      country.sharePercent !== null && `Estimated share ${country.sharePercent} percent`,
      country.strengths && `Strengths: ${country.strengths}`,
      country.companies.length > 0 && `Major companies: ${country.companies.join(', ')}`,
      country.tradePosition,
    ) as Part)]),
    ...section('Who controls key materials and technology', data.resourceControl.map((control) =>
      join(control.resource, control.controlledBy && `Controlled by ${control.controlledBy}`, control.note))),
    ...section('Five forces', [data.concentration, ...data.fiveForces.map((force) =>
      join(`${FORCE_NAMES[force.force]}: ${LEVEL_NAMES[force.rating]}`, force.reason))]),
    ...section('Competitive positions', data.competitors.map((company) => join(
      company.name,
      warningFor(company.name, company.symbol) || null,
      company.position && `Position: ${POSITION_NAMES[company.position]}`,
      company.marketSharePercent !== null && `Estimated market share ${company.marketSharePercent} percent`,
      company.businessModel && `Business model: ${company.businessModel}`,
      company.advantage && `Advantage: ${company.advantage}`,
      company.positive && `Positive: ${company.positive}`,
      company.negative && `Negative: ${company.negative}`,
    ))),
    ...section('Typical profitability and finances', data.profitability.map((range) =>
      join(`${range.metric}: ${range.typicalRange}`, range.note))),
    ...section('Pricing power', [data.pricingPower]),
  ];
}

function narrateOutlook(data: SectorOutlook): string[] {
  const { lifeCycle, cyclePosition, verdict } = data;
  return [
    ...section('Life cycle', lifeCycle ? [
      join(STAGE_NAMES[lifeCycle.stage], lifeCycle.nature && NATURE_NAMES[lifeCycle.nature], lifeCycle.reason),
    ] : []),
    ...section('Position in the economic cycle', cyclePosition
      ? [join(CYCLE_NAMES[cyclePosition.position], cyclePosition.reason)] : []),
    ...section('Demand drivers', data.demandDrivers.map((driver) => join(
      driver.driver, `A ${EFFECT_WORDS[driver.direction]} with ${LEVEL_NAMES[driver.impact].toLowerCase()} impact`,
      driver.detail))),
    ...section('Regulation', [
      data.regulators.length ? `Regulators: ${data.regulators.join(', ')}` : null,
      ...data.regulation.map((rule) => join(rule.topic, `A ${EFFECT_WORDS[rule.effect]}`, rule.detail)),
    ]),
    ...section('Opportunities', Object.entries(BUCKET_NAMES).flatMap(([bucket, name]) => data.opportunities
      .filter((item) => item.bucket === bucket).map((item) => join(`${name}: ${item.title}`, item.detail)))),
    ...section('Risk map', [...LEVELS].reverse().flatMap((level) => data.riskMap
      .filter((risk) => risk.level === level)
      .map((risk) => join(`${LEVEL_NAMES[level]} risk: ${risk.risk}`, risk.detail)))),
    ...section('Sector dashboard', verdict ? [
      `Sector attractiveness: ${LEVEL_NAMES[verdict.attractiveness]}`,
      `Competitive intensity: ${LEVEL_NAMES[verdict.competitiveIntensity]}`,
      `Long-term opportunity: ${LEVEL_NAMES[verdict.longTermOpportunity]}`,
      verdict.biggestDriver && `Biggest growth driver: ${verdict.biggestDriver}`,
      verdict.biggestRisk && `Biggest risk: ${verdict.biggestRisk}`,
      verdict.reasoning,
    ] : []),
  ];
}

/** The heading and its sentences; nothing for a section without text. */
function section(heading: string, parts: readonly Part[]): string[] {
  const lines = parts.filter((part): part is string => !!part?.trim()).map(sentence);
  return lines.length ? [sentence(heading), ...lines] : [];
}

/** The given parts as sentences of one line. */
function join(...parts: (Part | false)[]): string {
  return parts.filter((part): part is string => !!part).map(sentence).join(' ');
}

/** Ends with punctuation, so that the voice pauses. */
function sentence(text: string): string {
  const trimmed = text.trim();
  return !trimmed || /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Cut after a sentence where possible, else between words. */
export function toChunks(text: string): string[] {
  const chunks: string[] = [];
  let rest = text.trim();
  while (rest.length > MAX_CHUNK_LENGTH) {
    const window = rest.slice(0, MAX_CHUNK_LENGTH + 1);
    const sentenceEnd = Math.max(window.lastIndexOf('. '), window.lastIndexOf('? '), window.lastIndexOf('! '));
    const space = window.lastIndexOf(' ');
    const cut = sentenceEnd > 0 ? sentenceEnd + 1 : space > 0 ? space : MAX_CHUNK_LENGTH;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return rest ? [...chunks, rest] : chunks;
}
