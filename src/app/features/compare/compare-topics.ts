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
  left: Fact | null;
  right: Fact | null;
  better: 'left' | 'right' | null;
}

export interface TopicRow {
  id: string;
  title: string;
  facts: FactRow[];
  /** False when neither side has more than figures here. */
  hasDetails: boolean;
  left: Topic | null;
  right: Topic | null;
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

/** The topics of both sides one after another; a topic neither side has anything on is left out. */
export function compareTopics(left: readonly Topic[], right: readonly Topic[]): TopicRow[] {
  const ids = [...new Set([...left, ...right].map((topic) => topic.id))];
  return ids.flatMap((id) => {
    const ofLeft = left.find((topic) => topic.id === id) ?? null;
    const ofRight = right.find((topic) => topic.id === id) ?? null;
    const facts = compareFacts(ofLeft?.facts ?? [], ofRight?.facts ?? []);
    const hasDetails = hasMoreThanFacts(ofLeft) || hasMoreThanFacts(ofRight);
    return facts.length || hasDetails ? [{ id, title: (ofLeft ?? ofRight)!.title, facts, hasDetails, left: ofLeft, right: ofRight }] : [];
  });
}

/** True when the topic holds texts, findings or free parts, not only figures. */
export function hasMoreThanFacts(topic: Topic | null): boolean {
  return !!(topic?.texts?.length || topic?.points?.length || topic?.stocks?.length || topic?.sections?.length || topic?.news?.length);
}

/** One row per figure: first what both sides have, then what only one of them has, each in the order of its side. */
export function compareFacts(left: readonly Fact[], right: readonly Fact[]): FactRow[] {
  const ofLeft = byKey(left);
  const ofRight = byKey(right);
  const rows = [...new Set([...ofLeft.keys(), ...ofRight.keys()])].map((key): FactRow => {
    const first = ofLeft.get(key) ?? null;
    const second = ofRight.get(key) ?? null;
    return { key, label: (first ?? second)!.label, left: first, right: named(second, first), better: betterSide(first, second) };
  });
  const isShared = (row: FactRow): boolean => !!row.left && !!row.right;
  return [...rows.filter(isShared), ...rows.filter((row) => !isShared(row))];
}

/** Two figures of one side with the same key (revenue of two years) both stay: the second keeps its own name as key. */
function byKey(facts: readonly Fact[]): Map<string, Fact> {
  const found = new Map<string, Fact>();
  for (const fact of facts) {
    found.set(found.has(fact.key) ? fact.label.toLowerCase() : fact.key, fact);
  }
  return found;
}

/** The right side's figure says its own name when a year or period in either name differs, so unlike years are not mistaken for like. */
function named(fact: Fact | null, other: Fact | null): Fact | null {
  if (!fact || !other || fact.label === other.label || !/\d/.test(fact.label + other.label)) {
    return fact;
  }
  return { ...fact, note: texts(fact.label, fact.note).join(' · ') };
}

function betterSide(left: Fact | null, right: Fact | null): 'left' | 'right' | null {
  const better = left?.better;
  if (!left || !right || !better || better !== right.better) {
    return null;
  }
  const first = amountOf(left);
  const second = amountOf(right);
  if (!first || !second || first.isPercent !== second.isPercent || first.value === second.value) {
    return null;
  }
  // A fall is written as 18% or -18%; a negative debt ratio means lost equity, not little debt.
  if (left.key.includes('drawdown')) {
    return Math.abs(first.value) < Math.abs(second.value) ? 'left' : 'right';
  }
  if (better === 'lower' && (first.value < 0 || second.value < 0)) {
    return null;
  }
  return first.value > second.value === (better === 'higher') ? 'left' : 'right';
}

function amountOf(fact: Fact): { value: number; isPercent: boolean } | null {
  if (fact.amount === undefined) {
    return readFigure(fact.value);
  }
  return fact.amount === null || !Number.isFinite(fact.amount) ? null : { value: fact.amount, isPercent: false };
}
