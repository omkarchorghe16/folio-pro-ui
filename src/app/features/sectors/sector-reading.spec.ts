import { describe, expect, it } from 'vitest';
import { MAX_CHUNK_LENGTH, collectReading, toChunks } from './sector-reading';

function page(html: string): Element {
  const report = document.createElement('div');
  report.innerHTML = html;
  return report;
}

describe('reading the report', () => {
  it('reads text and tables but not charts, diagrams or hidden marks', () => {
    const report = page(`
      <section><h3>Overview</h3><p>Banks lend money</p></section>
      <app-sector-charts><h3>Chart title</h3></app-sector-charts>
      <section data-narration="skip"><h3>Value chain</h3></section>
      <span class="outlook"><span aria-hidden="true">x</span> ▲ Positive</span>
      <table><thead><tr><th>Company</th><th>Ticker</th></tr></thead>
        <tbody><tr><td>Sample Bank</td><td>SMP <span class="visually-hidden">Matches</span></td></tr></tbody></table>`);

    expect(collectReading('Banking', report).map((chunk) => chunk.text)).toEqual([
      'Banking analysis. These are AI-generated estimates and can be wrong.',
      'Overview.',
      'Banks lend money.',
      'Positive.',
      'Sample Bank. Ticker: SMP.',
    ]);
  });

  it('knows where on the page each spoken word stands', () => {
    const report = page('<p>  ▲ Strong <strong>growth</strong> ahead</p>');

    const chunk = collectReading('Banking', report)[1];

    expect(chunk.text).toBe('Strong growth ahead.');
    expect(chunk.element).toBe(report.querySelector('p'));
    expect(chunk.spans.map((span) => span.node.data.slice(span.nodeStart, span.nodeStart + span.length))).toEqual([
      'Strong',
      'growth',
      'ahead',
    ]);
    expect(chunk.spans.map((span) => chunk.text.slice(span.start, span.start + span.length))).toEqual(['Strong', 'growth', 'ahead']);
  });

  it('keeps the places when long text is cut into short pieces', () => {
    const long = `${'word '.repeat(60).trim()}. ${'next '.repeat(60).trim()}.`;

    const chunks = collectReading('Banking', page(`<p>${long}</p>`)).slice(1);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.text.length <= MAX_CHUNK_LENGTH)).toBe(true);
    expect(chunks.map((chunk) => chunk.text).join(' ')).toBe(long);
    for (const chunk of chunks) {
      const span = chunk.spans[0];
      expect(span.node.data.slice(span.nodeStart, span.nodeStart + span.length)).toBe(chunk.text);
    }
    expect(toChunks(long)).toHaveLength(chunks.length);
  });
});
