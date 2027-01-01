import { stickyHeaderBottom } from '../../shared/utils/sticky-header';
import { ReadingChunk } from './sector-reading';

/** Names of the highlights styled in src/styles, and the class of the card or row being read. */
export const SENTENCE_HIGHLIGHT = 'narration-sentence';
export const WORD_HIGHLIGHT = 'narration-word';
export const READING_CLASS = 'is-being-read';
/** Room taken by the bars that stay on top. */
const TOP_BARS_PIXELS = 130;
/** Room kept free at the bottom, so that the next line can be seen too. */
const BOTTOM_PIXELS = 60;
const SCROLLS = /auto|scroll/;

/**
 * Shows the place being read: marks its card or row, highlights the sentence and the current word, and scrolls to
 * the line, then to each word, when it is out of view. Sentence and word need the browser's custom highlights; the mark works everywhere.
 */
export class ReadingHighlight {
  private element: Element | null = null;

  showChunk(chunk: ReadingChunk): void {
    this.clear();
    this.element = chunk.element;
    this.element?.classList.add(READING_CLASS);
    const sentence = this.highlight(SENTENCE_HIGHLIGHT, chunk, 0, chunk.text.length);
    // The first line only: a long card or paragraph can be taller than the screen.
    this.follow(() => sentence[0]?.getClientRects?.()[0] ?? this.element?.getBoundingClientRect());
  }

  /** The word starting at this position of the chunk's text; length is worked out when the voice gives none. */
  showWord(chunk: ReadingChunk, start: number, length?: number): void {
    const wordLength = length || /^\S*/.exec(chunk.text.slice(start))![0].length;
    const word = this.highlight(WORD_HIGHLIGHT, chunk, start, start + wordLength);
    this.follow(() => word[0]?.getBoundingClientRect?.());
  }

  clear(): void {
    this.element?.classList.remove(READING_CLASS);
    this.element = null;
    const highlights = globalThis.CSS?.highlights;
    highlights?.delete(SENTENCE_HIGHLIGHT);
    highlights?.delete(WORD_HIGHLIGHT);
  }

  private highlight(name: string, chunk: ReadingChunk, from: number, to: number): Range[] {
    const ranges = rangesOf(chunk, from, to);
    const highlights = globalThis.CSS?.highlights;
    if (highlights && typeof globalThis.Highlight !== 'undefined') {
      // A spoken word that is not on the page, such as a column name, leaves no word highlighted.
      if (ranges.length) {
        highlights.set(name, new Highlight(...ranges));
      } else {
        highlights.delete(name);
      }
    }
    return ranges;
  }

  /**
   * Brings the place into view: first inside each list, table or popup that scrolls by itself, then in the page. A place that can be
   * seen already does not move. A popup stands still over the page, so the page behind it is left alone.
   */
  private follow(place: () => DOMRect | undefined): void {
    let isInPopup = false;
    for (let area = this.element?.parentElement; area && area !== document.body; area = area.parentElement) {
      const style = getComputedStyle(area);
      isInPopup ||= style.position === 'fixed';
      const scrollsDown = area.scrollHeight > area.clientHeight && SCROLLS.test(style.overflowY);
      const scrollsAcross = area.scrollWidth > area.clientWidth && SCROLLS.test(style.overflowX);
      if (!scrollsDown && !scrollsAcross) {
        continue;
      }
      const box = place();
      const edges = area.getBoundingClientRect();
      if (box?.height && scrollsDown) {
        // In a popup the analysis header stays on top of the report.
        const header = area.matches('.ai-analysis-body') ? area.querySelector('.detail-header')?.getBoundingClientRect().bottom : undefined;
        area.scrollTop += distance(box.top, box.bottom, header ?? edges.top, edges.bottom);
      }
      if (box?.height && scrollsAcross) {
        area.scrollLeft += distance(box.left, box.right, edges.left, edges.right);
      }
    }
    if (isInPopup) {
      return;
    }
    const box = place();
    const low = Math.max(
      TOP_BARS_PIXELS,
      stickyHeaderBottom(this.element?.closest('.ipo-ai, .stock-ai, app-sector-detail')?.querySelector('.detail-header')),
    );
    const top = box?.height ? distance(box.top, box.bottom, low, globalThis.innerHeight - BOTTOM_PIXELS) : 0;
    if (top) {
      // At once: the page's smooth scrolling would start again with every word and fall behind the voice.
      globalThis.scrollBy({ top, behavior: 'instant' });
    }
  }
}

/** The stretches of the page that hold the characters from..to of the piece. */
function rangesOf(chunk: ReadingChunk, from: number, to: number): Range[] {
  return chunk.spans.flatMap((span) => {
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
}

/** How far to scroll so that start..end stands in the middle of low..high; 0 when it is inside already. */
export function distance(start: number, end: number, low: number, high: number): number {
  return start >= low && end <= high ? 0 : (start + end) / 2 - (low + high) / 2;
}
