/** How the texts and figures of an AI answer are taken apart to be drawn. Nothing is added: an unusual text stays as it is. */

export interface FigureText {
  /** The number with its currency and sign, drawn large; the whole text when it is no figure. */
  lead: string;
  /** What follows the number, drawn small: "Cr in FY25". */
  rest: string;
  isFigure: boolean;
}

const LEADING_FIGURE =
  /^([~≈<>]?\s*[+\-−]?\s*(?:US\$|\$|₹|INR|Rs\.?|USD)?\s*[+\-−]?\d[\d,]*(?:\.\d+)?\s?(?:%|[x×](?![a-z])|(?:[KMBT]n?)?\+|[KMBT]n?\b)?)(.*)$/i;

export function splitFigure(text: string): FigureText {
  const match = LEADING_FIGURE.exec(text.trim());
  // A date, a range or a ratio such as 2026-12-08, 10-12%, 0.1% to 0.5% or 60:40 is no single figure.
  if (!match || /^\s*([-–—/:.\d]|to\s+\D{0,4}\d)/.test(match[2])) {
    return { lead: text, rest: '', isFigure: false };
  }
  return { lead: match[1].trim(), rest: match[2].trim(), isFigure: true };
}

/** Figures that are a part of a whole, so a bar from 0 to 100% says something true. */
const PART_OF_A_WHOLE =
  /\b(margins?|share|utili[sz]ation|occupancy|ownership|holding|weight|payout|top \d+|retention|subscribed|of (revenue|total|cost|sales))\b/i;

/** 0 to 100 for a percentage that is a part of a whole, else null. */
export function shareOf(label: string, value: string): number | null {
  const match = /^~?\s*(\d+(?:\.\d+)?)\s*%/.exec(value.trim());
  const percent = match ? Number(match[1]) : NaN;
  return percent > 0 && percent <= 100 && PART_OF_A_WHOLE.test(`${label} ${value}`) ? percent : null;
}

/** The first number of a text such as "18.4x" or "₹1,200 Cr"; null for a text that starts with a word. */
export function numberOf(text: string | null | undefined): number | null {
  const figure = splitFigure(text ?? '');
  const digits = figure.isFigure ? figure.lead.replace(/[−]/g, '-').replace(/[^\d.-]/g, '') : '';
  const value = Number.parseFloat(digits.replace(/^\.+/, ''));
  return Number.isFinite(value) ? value : null;
}

/** A dot after these ends no sentence. */
const ABBREVIATION = /(?:^|[\s(.])(?:[A-Z]|Rs|Inc|Ltd|Co|Corp|vs|No|approx|e\.g|i\.e|St|Dr|Mr|Ms|est)\.$/;

function sentencesOf(text: string): string[] {
  const sentences: string[] = [];
  for (const piece of text.trim().split(/(?<=[.!?])\s+(?=["“(]?[A-Z₹$\d])/)) {
    if (sentences.length && ABBREVIATION.test(sentences[sentences.length - 1])) {
      sentences[sentences.length - 1] += ` ${piece}`;
    } else if (piece) {
      sentences.push(piece);
    }
  }
  return sentences;
}

/** The first sentence, which is the point, and the others in short paragraphs. */
export function leadAndRest(text: string): { lead: string; rest: string[] } {
  const [first = '', ...others] = text.split(/\n+/).filter((paragraph) => paragraph.trim());
  const [lead = '', ...sentences] = sentencesOf(first);
  const rest: string[] = [];
  for (let index = 0; index < sentences.length; index += 2) {
    rest.push(sentences.slice(index, index + 2).join(' '));
  }
  return { lead, rest: [...rest, ...others] };
}

export interface Point {
  title: string;
  detail?: string | null;
}

/** "Debt: it has none" as a title and its detail; a bullet without such a start stays one text. */
export function toPoint(bullet: string): Point {
  const match = /^([^:.]{3,48}):\s+(\S.*)$/s.exec(bullet);
  return match ? { title: match[1], detail: match[2] } : { title: bullet };
}
