import { AnalysisTone } from '../../utils/analysis-tone';

interface Step {
  level: string;
  tone: AnalysisTone;
}

const step = (level: string, tone: AnalysisTone): Step => ({ level, tone });

/** From the left end of the dial to the right; the tone says whether a level is good for an investor, so a high risk is red and a high opportunity green. */
const SCALES = {
  quality: [step('LOW', 'bad'), step('MEDIUM', 'mid'), step('HIGH', 'good')],
  burden: [step('LOW', 'good'), step('MEDIUM', 'mid'), step('HIGH', 'bad')],
  risk: [step('LOW', 'good'), step('MEDIUM', 'mid'), step('HIGH', 'bad'), step('VERY_HIGH', 'bad')],
  price: [step('CHEAP', 'good'), step('FAIR', 'mid'), step('EXPENSIVE', 'bad')],
  offer: [step('ATTRACTIVE', 'good'), step('FAIR', 'mid'), step('EXPENSIVE', 'bad')],
  strength: [step('WEAK', 'bad'), step('AVERAGE', 'mid'), step('STRONG', 'good')],
  maturity: [step('SPECULATIVE', 'bad'), step('GROWING', 'mid'), step('ESTABLISHED', 'good')],
  spread: [step('CONCENTRATED', 'bad'), step('WELL_DIVERSIFIED', 'good')],
} as const satisfies Record<string, readonly Step[]>;

export type VerdictScale = keyof typeof SCALES;

export interface Dial {
  label: string;
  /** The level in words, such as "Very high". */
  text: string;
  /** Null when the level is not on the scale (unclear, not applicable): the dial has no needle then. */
  tone: AnalysisTone | null;
  /** Degrees from straight up, -90 to 90. */
  needle: number;
  arcs: { path: string; tone: AnalysisTone; isOn: boolean }[];
}

/** VERY_HIGH as "Very high". */
export function levelText(level: string): string {
  const words = level.replaceAll('_', ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function dialOf(label: string, scale: VerdictScale, level: string): Dial {
  const steps: readonly Step[] = SCALES[scale];
  const found = steps.findIndex((candidate) => candidate.level === level);
  const width = 180 / steps.length;
  return {
    label,
    text: levelText(level),
    tone: steps[found]?.tone ?? null,
    needle: found < 0 ? 0 : -90 + width * (found + 0.5),
    arcs: steps.map(({ tone }, index) => ({
      path: arc(-90 + width * index + 2, -90 + width * (index + 1) - 2),
      tone,
      isOn: index === found,
    })),
  };
}

/** A piece of a half circle around (50, 50), between two angles counted from straight up. */
function arc(from: number, to: number): string {
  const point = (angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return `${(50 + 40 * Math.sin(radians)).toFixed(2)} ${(50 - 40 * Math.cos(radians)).toFixed(2)}`;
  };
  return `M ${point(from)} A 40 40 0 0 1 ${point(to)}`;
}
