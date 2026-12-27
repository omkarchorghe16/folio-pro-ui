/** The colour of a finding in an AI analysis: green, yellow or red. The word beside it always says the same. */
export type AnalysisTone = 'good' | 'mid' | 'bad';

export const TONE_OF_EFFECT = { TAILWIND: 'good', HEADWIND: 'bad', NEUTRAL: 'mid' } as const satisfies Record<string, AnalysisTone>;

const TONE_OF_WORD: Readonly<Record<string, AnalysisTone>> = {
  tailwind: 'good',
  positive: 'good',
  strong: 'good',
  strength: 'good',
  neutral: 'mid',
  mixed: 'mid',
  average: 'mid',
  headwind: 'bad',
  negative: 'bad',
  weak: 'bad',
  weakness: 'bad',
};

/** The tone of a table cell that holds only a rating word, such as POSITIVE or Weak; null for any other text. */
export function toneOfWord(text: string): AnalysisTone | null {
  return TONE_OF_WORD[text.trim().toLowerCase()] ?? null;
}

/** The tone of a part named after one side only, such as "Key strengths"; null for "Strengths and weaknesses". */
export function toneOfTitle(title: string): AnalysisTone | null {
  const isGood = /\b(strengths?|tailwinds?|positives|pros)\b/i.test(title);
  const isBad = /\b(weakness(es)?|headwinds?|negatives|cons|red flags?)\b/i.test(title);
  return isGood === isBad ? null : isGood ? 'good' : 'bad';
}
