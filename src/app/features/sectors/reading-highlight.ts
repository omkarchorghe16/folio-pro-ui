import { ReadingChunk } from './sector-reading';

/** Names of the highlights styled in src/styles, and the class of the card or row being read. */
export const SENTENCE_HIGHLIGHT = 'narration-sentence';
export const WORD_HIGHLIGHT = 'narration-word';
export const READING_CLASS = 'is-being-read';
/** Room taken by the bars that stay on top. */
const TOP_BARS_PIXELS = 130;

/**
 * Shows the place being read: marks its card or row, highlights the sentence and the current word, and scrolls there
 * when it is out of view. Sentence and word need the browser's custom highlights; the mark works everywhere.
 */
export class ReadingHighlight {
  private element: Element | null = null;

  showChunk(chunk: ReadingChunk): void {
    this.clear();
    this.element = chunk.element;
    this.element?.classList.add(READING_CLASS);
    this.highlight(SENTENCE_HIGHLIGHT, chunk, 0, chunk.text.length);
    this.scrollIntoView();
  }

  /** The word starting at this position of the chunk's text; length is worked out when the voice gives none. */
  showWord(chunk: ReadingChunk, start: number, length?: number): void {
    const wordLength = length || /^\S*/.exec(chunk.text.slice(start))![0].length;
    this.highlight(WORD_HIGHLIGHT, chunk, start, start + wordLength);
  }

  clear(): void {
    this.element?.classList.remove(READING_CLASS);
    this.element = null;
    const highlights = globalThis.CSS?.highlights;
    highlights?.delete(SENTENCE_HIGHLIGHT);
    highlights?.delete(WORD_HIGHLIGHT);
  }

  private highlight(name: string, chunk: ReadingChunk, from: number, to: number): void {
    const highlights = globalThis.CSS?.highlights;
    if (!highlights || typeof globalThis.Highlight === 'undefined') {
      return;
    }
    const ranges = chunk.spans.flatMap((span) => {
      const first = Math.max(span.start, from);
      const end = Math.min(span.start + span.length, to);
      if (end <= first || !span.node.isConnected) {
        return [];
      }
      const range = new Range();
      range.setStart(span.node, span.nodeStart + first - span.start);
      range.setEnd(span.node, span.nodeStart + end - span.start);
      return [range];
    });
    // A spoken word that is not on the page, such as a column name, leaves no word highlighted.
    if (ranges.length) {
      highlights.set(name, new Highlight(...ranges));
    } else {
      highlights.delete(name);
    }
  }

  private scrollIntoView(): void {
    const box = this.element?.getBoundingClientRect();
    // In a popup the report scrolls inside the popup's body, under the analysis header that stays on top of it.
    const popup = this.element?.closest('.ai-analysis-body');
    const header = popup?.querySelector('.detail-header')?.getBoundingClientRect().bottom;
    const body = popup?.getBoundingClientRect();
    const top = header ?? body?.top ?? TOP_BARS_PIXELS;
    if (box && (box.top < top || box.bottom > (body?.bottom ?? globalThis.innerHeight))) {
      this.element?.scrollIntoView?.({ block: 'center' });
    }
  }
}
