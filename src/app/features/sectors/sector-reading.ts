/**
 * What is read aloud is taken from the report on screen, so that each spoken word has its place there to highlight.
 * Parts marked data-narration="skip" (the charts and the value chain diagram) are left out.
 */

/** Browsers may stop in the middle of a long text, so it is spoken in pieces no longer than this. */
export const MAX_CHUNK_LENGTH = 220;

/** Each of these is read as its own sentence; a table row is one, with its column names. */
const BLOCKS = 'h3,h4,p,li,dt,dd,tr,div';
const SKIPPED = [
  '[data-narration="skip"]',
  'app-sector-charts',
  'app-donut-chart',
  'app-add-to-watchlist',
  '[aria-hidden="true"]',
  '.visually-hidden',
  'thead',
  '.stage-track li:not([aria-current])',
].join(',');
/** Marks that a voice would name aloud. They are replaced by spaces, which keeps every other character in place. */
const SILENT_MARKS = /[▲▼●→↓★☆✓⚠·|]/g;

/** Where a stretch of the spoken text stands in the page. */
interface Span {
  start: number;
  length: number;
  node: Text;
  nodeStart: number;
}

export interface ReadingChunk {
  text: string;
  /** The card, row or paragraph it comes from; null for the opening words, which are not on the page. */
  element: Element | null;
  /** Positions are within text. */
  spans: Span[];
}

interface Block {
  element: Element;
  text: string;
  spans: Span[];
}

/** The report's text in reading order, cut into pieces to speak one after the other. */
export function collectReading(sectorName: string, report: Element): ReadingChunk[] {
  const opening = `${sectorName} analysis. These are AI-generated estimates and can be wrong.`;
  return [{ text: opening, element: null, spans: [] }, ...collectBlocks(report).flatMap(toBlockChunks)];
}

function collectBlocks(report: Element): Block[] {
  const blocks: Block[] = [];
  const walker = report.ownerDocument.createTreeWalker(report, NodeFilter.SHOW_TEXT);
  let cell: Element | null = null;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const parent = node.parentElement;
    const words = node.data.replace(SILENT_MARKS, ' ');
    if (!parent || !words.trim() || parent.closest(SKIPPED)) {
      continue;
    }
    const element = parent.closest('tr') ?? parent.closest(BLOCKS) ?? parent;
    let block = blocks.at(-1);
    if (block?.element !== element) {
      block = { element, text: '', spans: [] };
      blocks.push(block);
      cell = null;
    }
    const nextCell = parent.closest('td,th');
    if (block.text) {
      // A new table cell starts a new sentence.
      block.text += nextCell !== cell ? `${endsSentence(block.text) ? '' : '.'} ` : ' ';
    }
    if (nextCell !== cell) {
      block.text += columnName(nextCell);
      cell = nextCell;
    }
    const leading = words.length - words.trimStart().length;
    const trimmed = words.trim();
    block.spans.push({ start: block.text.length, length: trimmed.length, node, nodeStart: leading });
    block.text += trimmed;
  }
  return blocks;
}

/** "Ticker: " before a cell of the column Ticker; nothing for the first column, which names the row. */
function columnName(cell: Element | null): string {
  const index = cell ? Array.from(cell.parentElement?.children ?? []).indexOf(cell) : 0;
  const heading = index > 0 ? cell?.closest('table')?.querySelectorAll('thead th')[index]?.textContent?.trim() : '';
  return heading ? `${heading}: ` : '';
}

function endsSentence(text: string): boolean {
  return /[.!?:]$/.test(text);
}

function toBlockChunks(block: Block): ReadingChunk[] {
  // Ends with punctuation, so that the voice pauses.
  const text = endsSentence(block.text) ? block.text : `${block.text}.`;
  let from = 0;
  return toChunks(text).map((piece) => {
    const start = text.indexOf(piece, from);
    from = start + piece.length;
    const spans = block.spans.flatMap((span) => {
      const first = Math.max(span.start, start);
      const end = Math.min(span.start + span.length, from);
      return end > first
        ? [{ start: first - start, length: end - first, node: span.node, nodeStart: span.nodeStart + first - span.start }]
        : [];
    });
    return { text: piece, element: block.element, spans };
  });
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
