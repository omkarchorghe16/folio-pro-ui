import { CryptoAnalysisContent } from '../../core/crypto/crypto.models';
import { EtfAnalysisContent } from '../../core/etf/etf.models';
import { MfAnalysisContent } from '../../core/mutual-funds/mutual-fund.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { AnalysisNewsItem, AnalysisSection, FundamentalsContent, SizeClass } from '../../core/sectors/sector-research.models';
import { StockAnalysisContent } from '../../core/watchlists/stock-analysis.models';
import { ReadingStage, stageOf } from '../../shared/components/analysis-sections/reading-stage';
import { TONE_OF_EFFECT } from '../../shared/utils/analysis-tone';
import { BetterWhen, periodLabel } from './compare-labels';
import { Fact, Point, Topic, aiFact, texts } from './compare-topics';

/*
 * The saved AI analysis of each kind as topics, in the reading order of every analysis (docs/screens.md). Every kind always
 * gives the same topics, some of them empty, so that the two sides line up.
 */

export function stockTopics(c: StockAnalysisContent, market: WatchlistMarket): Topic[] {
  const extra = freeParts(c.sections, c.news);
  const book = c.orderBook;
  return [
    { id: 'summary', title: 'Summary', texts: texts(c.summary, c.business) },
    verdictTopic(c.verdict?.reasoning, [
      level('Attractiveness', c.verdict?.attractiveness, 'higher'),
      level('Risk', c.verdict?.riskLevel, 'lower'),
      level('Valuation', c.verdict?.valuation, 'lower'),
      level('Opportunity', c.verdict?.opportunity, 'higher'),
    ]),
    { id: 'key-facts', title: 'Key facts', facts: metrics(c.keyFacts) },
    { id: 'segments', title: 'Revenue split', facts: shares(c.segments) },
    {
      id: 'order-book',
      title: 'Order book',
      facts: book?.amount
        ? [
            aiFact('Order book', orderAmount(book.amount, market), book.asOf),
            ...(book.yearsOfRevenue === null ? [] : [aiFact('Years of revenue', String(book.yearsOfRevenue))]),
            ...(book.percentOfMarketValue === null ? [] : [aiFact('Share of market value', percent(book.percentOfMarketValue))]),
            ...book.history.map(({ period, amount }): Fact => {
              const label = `Order book, ${period}`;
              return { key: label.toLowerCase(), label, value: orderAmount(amount, market) };
            }),
          ]
        : [],
      texts: book?.amount ? texts(book.note) : [],
    },
    extra('business'),
    fundamentalsTopic(c.fundamentals),
    extra('numbers'),
    { id: 'strengths', title: 'Strengths', points: c.strengths.map((title) => ({ title, tone: 'good' })) },
    { id: 'weaknesses', title: 'Weaknesses', points: c.weaknesses.map((title) => ({ title, tone: 'bad' })) },
    {
      id: 'peers',
      title: 'Peers',
      points: c.peers.map((peer) => ({
        title: nameAndTicker(peer.name, peer.symbol),
        badge: peer.peRatio ? `P/E ${peer.peRatio}` : undefined,
        about: texts(size(peer.scale, peer.marketCap), peer.niche).join(' · '),
        detail: peer.comparison,
      })),
    },
    extra('position'),
    { id: 'valuation', title: 'Valuation', texts: texts(c.valuation) },
    performanceTopic('Share price', c.performance),
    extra('price'),
    driversTopic('What moves it', c.drivers),
    { id: 'outlook', title: 'Outlook', texts: texts(c.outlook) },
    extra('growth'),
    risksTopic(c.risks),
    extra('risk'),
    extra('more'),
    listTopic('research', 'Research further', c.verdict?.researchFurther),
    listTopic('watch', 'Watch', c.verdict?.watch),
    { id: 'notes', title: 'Notes', texts: texts(c.notes) },
  ];
}

export function etfTopics(c: EtfAnalysisContent): Topic[] {
  const extra = freeParts(c.sections, c.news);
  return [
    { id: 'summary', title: 'Summary', texts: texts(c.summary, c.objective) },
    verdictTopic(c.verdict?.reasoning, [
      level('Attractiveness', c.verdict?.attractiveness, 'higher'),
      level('Risk', c.verdict?.riskLevel, 'lower'),
      level('Cost', c.verdict?.cost, 'lower'),
      level('Opportunity', c.verdict?.opportunity, 'higher'),
    ]),
    { id: 'key-facts', title: 'Key facts', facts: metrics(c.keyFacts) },
    {
      id: 'holdings',
      title: 'Largest holdings',
      facts: c.holdings.map((item) =>
        share(nameAndTicker(item.name ?? item.symbol ?? '—', item.name ? item.symbol : null), item.weightPercent, item.symbol),
      ),
    },
    { id: 'sectors', title: 'Sector split', facts: shares(c.sectors) },
    { id: 'stocks', title: 'Stocks it holds', stocks: c.stocks ?? [] },
    extra('business'),
    fundamentalsTopic(c.fundamentals),
    extra('numbers'),
    {
      id: 'alternatives',
      title: 'Similar ETFs',
      points: c.alternatives.map((item) => ({
        title: nameAndTicker(item.name, item.symbol),
        about: size(item.scale, item.aum),
        detail: item.comparison,
      })),
    },
    extra('position'),
    performanceTopic('Performance', c.performance),
    extra('price'),
    driversTopic('What moves it', c.drivers),
    extra('growth'),
    risksTopic(c.risks),
    extra('risk'),
    { id: 'suitability', title: 'Who it suits', texts: texts(c.suitability) },
    { id: 'tax', title: 'Tax', texts: texts(c.taxation) },
    extra('more'),
    listTopic('research', 'Research further', c.verdict?.researchFurther),
    listTopic('avoid', 'Avoid', c.verdict?.avoid),
    { id: 'notes', title: 'Notes', texts: texts(c.notes) },
  ];
}

export function fundTopics(c: MfAnalysisContent): Topic[] {
  const extra = freeParts(c.sections);
  return [
    { id: 'summary', title: 'Summary', texts: texts(c.summary, c.whatItIs) },
    verdictTopic(c.verdict?.reasoning, [
      level('Attractiveness', c.verdict?.attractiveness, 'higher'),
      level('Risk', c.verdict?.riskLevel, 'lower'),
      level('Cost', c.verdict?.cost, 'lower'),
      level('Opportunity', c.verdict?.opportunity, 'higher'),
    ]),
    { id: 'key-facts', title: 'Key facts', facts: metrics(c.keyFacts) },
    { id: 'portfolio', title: 'What it holds', texts: texts(c.portfolio) },
    extra('business'),
    extra('numbers'),
    {
      id: 'alternatives',
      title: 'Similar funds',
      points: c.alternatives.map((item) => ({ title: item.name, detail: texts(item.amc, item.note).join(' · ') })),
    },
    extra('position'),
    {
      id: 'performance',
      title: 'Performance and risk figures',
      facts: [...asOf(c.performance?.asOf), ...metrics(c.performance?.risk ?? [])],
      texts: texts(c.performance?.summary),
    },
    extra('price'),
    driversTopic('What moves it', c.drivers),
    extra('growth'),
    risksTopic(c.risks),
    extra('risk'),
    { id: 'suitability', title: 'Who it suits', texts: texts(c.suitability) },
    { id: 'tax', title: 'Tax', texts: texts(c.taxation) },
    extra('more'),
    listTopic('research', 'Research further', c.verdict?.researchFurther),
    listTopic('avoid', 'Avoid', c.verdict?.avoid),
    { id: 'notes', title: 'Notes', texts: texts(c.notes) },
  ];
}

export function cryptoTopics(c: CryptoAnalysisContent): Topic[] {
  const extra = freeParts(c.sections);
  return [
    { id: 'summary', title: 'Summary', texts: texts(c.summary, c.whatItIs) },
    verdictTopic(c.verdict?.reasoning, [
      level('Attractiveness', c.verdict?.attractiveness, 'higher'),
      level('Risk', c.verdict?.riskLevel, 'lower'),
      level('Maturity', c.verdict?.maturity),
      level('Opportunity', c.verdict?.opportunity, 'higher'),
    ]),
    listTopic('use-cases', 'Used for', c.useCases),
    { id: 'key-facts', title: 'At a glance', facts: metrics(c.stats) },
    { id: 'technology', title: 'Technology', points: c.technology },
    extra('business'),
    {
      id: 'tokenomics',
      title: 'Supply and tokenomics',
      facts: metrics(c.tokenomics?.metrics ?? []),
      texts: texts(c.tokenomics?.summary),
    },
    extra('numbers'),
    {
      id: 'competitors',
      title: 'Competitors',
      points: c.competitors.map((item) => ({ title: nameAndTicker(item.name, item.symbol), detail: item.comparison })),
    },
    extra('position'),
    performanceTopic('Price behaviour', c.performance),
    extra('price'),
    driversTopic('What moves the price', c.drivers),
    extra('growth'),
    risksTopic(c.risks),
    { id: 'regulation', title: 'Regulation', texts: texts(c.regulation) },
    { id: 'security', title: 'Security', texts: texts(c.security) },
    extra('risk'),
    {
      id: 'developments',
      title: 'Recent developments',
      points: c.developments.map((item) => ({ title: item.title, badge: item.period ?? undefined, detail: item.detail })),
    },
    extra('more'),
    listTopic('research', 'Research further', c.verdict?.researchFurther),
    listTopic('avoid', 'Avoid', c.verdict?.avoid),
    { id: 'notes', title: 'Notes', texts: texts(c.notes) },
  ];
}

const STAGE_TITLES: Record<ReadingStage, string> = {
  business: 'More on the business',
  numbers: 'More on the numbers',
  position: 'More on its position',
  price: 'More on the price',
  growth: 'More on growth',
  risk: 'More on the risks',
  more: 'News and more',
};

function freeParts(sections: AnalysisSection[] = [], news: AnalysisNewsItem[] = []): (stage: ReadingStage) => Topic {
  return (stage) => ({
    id: `more-${stage}`,
    title: STAGE_TITLES[stage],
    sections: sections.filter((section) => stageOf(section.title) === stage),
    news: stage === 'more' ? news : [],
  });
}

/** From best known to least: a level's place, for finding the better side. */
const LEVELS: Readonly<Record<string, number>> = { LOW: 1, MEDIUM: 2, HIGH: 3, VERY_HIGH: 4, CHEAP: 1, FAIR: 2, EXPENSIVE: 3 };
const RATINGS: Readonly<Record<string, number>> = { WEAK: 1, AVERAGE: 2, STRONG: 3 };

/** VERY_HIGH as "Very high". */
function words(value: string): string {
  const text = value.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function level(label: string, value: string | undefined, better?: BetterWhen): Fact | null {
  return value ? { key: label.toLowerCase(), label, value: words(value), amount: LEVELS[value] ?? null, better } : null;
}

function verdictTopic(reasoning: string | null | undefined, levels: (Fact | null)[]): Topic {
  return { id: 'verdict', title: 'Verdict', facts: levels.filter((fact) => fact !== null), texts: texts(reasoning) };
}

function metrics(items: readonly { label: string; value: string; note: string | null }[]): Fact[] {
  return items.map((item) => aiFact(item.label, item.value, item.note));
}

function fundamentalsTopic(fundamentals: FundamentalsContent | null | undefined): Topic {
  const groups = fundamentals?.groups ?? [];
  return {
    id: 'fundamentals',
    title: 'Fundamentals',
    facts: [
      ...asOf(fundamentals?.asOf),
      ...groups
        .filter((group) => group.rating)
        .map((group): Fact => ({
          key: `rating ${group.name.toLowerCase()}`,
          label: `${group.name} rating`,
          value: words(group.rating),
          amount: RATINGS[group.rating] ?? null,
          better: 'higher',
        })),
      ...groups.flatMap((group) => metrics(group.metrics)),
    ],
    texts: texts(fundamentals?.assessment),
  };
}

function performanceTopic(
  title: string,
  performance: {
    asOf: string | null;
    returns: { period: string; percent: number | null }[];
    risk: { label: string; value: string; note: string | null }[];
    notes: string | null;
  } | null,
): Topic {
  const returns = (performance?.returns ?? []).map((item): Fact => {
    const label = periodLabel(item.period);
    return {
      key: `return ${label.toLowerCase()}`,
      label: `Return, ${label}`,
      value: percent(item.percent),
      amount: item.percent,
      // Over several years one AI writes the total and another the yearly figure, without saying which.
      better: /^1 year$|month|week|day|a year$/.test(label) ? 'higher' : undefined,
    };
  });
  return {
    id: 'performance',
    title,
    facts: [...asOf(performance?.asOf), ...returns, ...metrics(performance?.risk ?? [])],
    texts: texts(performance?.notes),
  };
}

const EFFECTS = { TAILWIND: '▲ Tailwind', HEADWIND: '▼ Headwind', NEUTRAL: '● Neutral' } as const;

function driversTopic(
  title: string,
  drivers: readonly { title: string; effect: keyof typeof EFFECTS; impact: string; detail: string | null }[],
): Topic {
  return {
    id: 'drivers',
    title,
    points: drivers.map((item): Point => ({
      title: item.title,
      badge: `${EFFECTS[item.effect]}, ${item.impact.toLowerCase()} impact`,
      tone: TONE_OF_EFFECT[item.effect],
      detail: item.detail,
    })),
  };
}

function risksTopic(risks: readonly { title: string; level: string; detail: string | null }[]): Topic {
  return {
    id: 'risks',
    title: 'Risks',
    points: risks.map((item) => ({ title: item.title, badge: words(item.level), level: item.level, detail: item.detail })),
  };
}

function listTopic(id: string, title: string, items: readonly string[] = []): Topic {
  return { id, title, points: items.map((item) => ({ title: item })) };
}

function shares(items: readonly { name: string; percent: number | null }[]): Fact[] {
  return items.map((item) => share(item.name, item.percent));
}

/** A share of a whole, matched by its ticker or its exact name. */
function share(label: string, value: number | null, key?: string | null): Fact {
  return { key: (key || label).trim().toLowerCase(), label, value: percent(value) };
}

function percent(value: number | null): string {
  return value === null ? '—' : `${value}%`;
}

function asOf(day: string | null | undefined): Fact[] {
  return day ? [{ key: 'as of', label: 'As of', value: day }] : [];
}

/** In the unit the analysis uses: US$ billion, or ₹ crore. */
function orderAmount(amount: number | null, market: WatchlistMarket): string {
  if (amount === null) {
    return '—';
  }
  return market === 'India' ? `₹${amount.toLocaleString('en-IN')} Cr` : `US$${amount.toLocaleString('en-US')} billion`;
}

/** "Small · $1.2B"; empty when the AI gave neither. */
function size(scale: SizeClass | undefined, amount: string | null | undefined): string {
  return texts(scale ? words(scale) : '', amount).join(' · ');
}

function nameAndTicker(name: string, symbol: string | null): string {
  return symbol ? `${name} (${symbol})` : name;
}
