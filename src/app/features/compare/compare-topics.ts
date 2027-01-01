import { AnalysisNewsItem, AnalysisSection, StockRow } from '../../core/sectors/sector-research.models';
import { AnalysisTone } from '../../shared/utils/analysis-tone';
import { ReadingStage } from '../../shared/components/analysis-sections/reading-stage';
import { BetterWhen, betterWhen, factKey, readFigure } from './compare-labels';

/** One named figure of one side. */
export interface Fact {
  /** What it is about: facts of the two sides with the same key share a row. */
  key: string;
  label: string;
  value: string;
  note?: string | null;
  /** The raw number, for finding the better side; without it nothing is marked. */
  amount?: number | null;
  better?: BetterWhen;
}

/** One finding: a strength, a risk, a peer. */
export interface Point {
  title: string;
  /** A short line of facts under the title: a peer's size and niche. */
  about?: string;
  detail?: string | null;
  badge?: string;
  /** LOW to VERY_HIGH colours the badge as on the analysis pages. */
  level?: string;
  tone?: AnalysisTone;
}

/** One subject the two sides are compared on, as one side fills it. */
export interface Topic {
  id: string;
  title: string;
  facts?: Fact[];
  texts?: string[];
  points?: Point[];
  /** The table of the stocks an ETF holds. */
  stocks?: StockRow[];
  /** Parts the prompt named freely. Their titles differ per analysis, so they are lined up by reading stage. */
  sections?: AnalysisSection[];
  stage?: ReadingStage;
  news?: AnalysisNewsItem[];
}

export interface FactRow {
  key: string;
  label: string;
  /** One per side, in their order; null where a side has no such figure. */
  cells: (Fact | null)[];
  /** The sides with the best figure; empty when there is no clear best. */
  best: number[];
}

export interface TopicRow {
  id: string;
  title: string;
  facts: FactRow[];
  /** False when no side has more than figures here. */
  hasDetails: boolean;
  /** One per side, in their order. */
  sides: (Topic | null)[];
}

/** A fact as an AI wrote it: the number is read from its text. */
export function aiFact(label: string, value: string, note?: string | null): Fact {
  const key = factKey(label);
  return { key, label, value, note, better: betterWhen(key) };
}

/** The texts that hold something. */
export function texts(...values: (string | null | undefined)[]): string[] {
  return values.filter((value): value is string => !!value?.trim());
}

/** The topics of all sides one after another; a topic no side has anything on is left out. */
export function compareTopics(sides: readonly (readonly Topic[])[]): TopicRow[] {
  const ids = [...new Set(sides.flat().map((topic) => topic.id))];
  return ids.flatMap((id) => {
    const found = sides.map((topics) => topics.find((topic) => topic.id === id) ?? null);
    const facts = compareFacts(found.map((topic) => topic?.facts ?? []));
    const hasDetails = found.some(hasMoreThanFacts);
    return facts.length || hasDetails ? [{ id, title: found.find((topic) => topic)!.title, facts, hasDetails, sides: found }] : [];
  });
}

/** True when the topic holds texts, findings or free parts, not only figures. */
export function hasMoreThanFacts(topic: Topic | null): boolean {
  return !!(topic?.texts?.length || topic?.points?.length || topic?.stocks?.length || topic?.sections?.length || topic?.news?.length);
}

/** One row per figure: first what the most sides have, each in the order of its side. */
export function compareFacts(sides: readonly (readonly Fact[])[]): FactRow[] {
  const maps = sides.map(byKey);
  const rows = [...new Set(maps.flatMap((facts) => [...facts.keys()]))].map((key): FactRow => {
    const cells = maps.map((facts) => facts.get(key) ?? null);
    const first = cells.find((fact) => fact)!;
    return { key, label: first.label, cells: cells.map((fact) => (fact === first ? fact : named(fact, first))), best: bestSides(cells) };
  });
  const known = (row: FactRow): number => row.cells.filter((fact) => fact).length;
  return rows.sort((first, second) => known(second) - known(first));
}

/** Two figures of one side with the same key (revenue of two years) both stay: the second keeps its own name as key. */
function byKey(facts: readonly Fact[]): Map<string, Fact> {
  const found = new Map<string, Fact>();
  for (const fact of facts) {
    found.set(found.has(fact.key) ? fact.label.toLowerCase() : fact.key, fact);
  }
  return found;
}

/** A later side's figure says its own name when a year or period in either name differs, so unlike years are not mistaken for like. */
function named(fact: Fact | null, other: Fact | null): Fact | null {
  if (!fact || !other || fact.label === other.label || !/\d/.test(fact.label + other.label)) {
    return fact;
  }
  return { ...fact, note: texts(fact.label, fact.note).join(' · ') };
}

/** The best among the sides that have the figure; none when they cannot be compared with each other or are all the same. */
function bestSides(cells: readonly (Fact | null)[]): number[] {
  const facts = cells.flatMap((fact, side) => (fact ? [{ fact, side, amount: amountOf(fact) }] : []));
  const better = facts[0]?.fact.better;
  const isPercent = facts[0]?.amount?.isPercent;
  if (facts.length < 2 || !better || facts.some(({ fact, amount }) => fact.better !== better || amount?.isPercent !== isPercent)) {
    return [];
  }
  // A fall is written as 18% or -18%; a negative debt ratio means lost equity, not little debt.
  const isFall = facts[0].fact.key.includes('drawdown');
  const values = facts.map(({ amount }) => (isFall ? Math.abs(amount!.value) : amount!.value));
  if (better === 'lower' && values.some((value) => value < 0)) {
    return [];
  }
  const best = isFall || better === 'lower' ? Math.min(...values) : Math.max(...values);
  return values.every((value) => value === best) ? [] : facts.filter((_, index) => values[index] === best).map(({ side }) => side);
}

function amountOf(fact: Fact): { value: number; isPercent: boolean } | null {
  if (fact.amount === undefined) {
    return readFigure(fact.value);
  }
  return fact.amount === null || !Number.isFinite(fact.amount) ? null : { value: fact.amount, isPercent: false };
}
