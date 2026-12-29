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

    expect(collectReading(report).map((chunk) => chunk.text)).toEqual([
      'Overview.',
      'Banks lend money.',
      'Positive.',
      'Sample Bank. Ticker: SMP.',
    ]);
  });

  it('reads the column names of each table with its first row only, and says when a cell is empty', () => {
    const table = (name: string) => `
      <table><thead><tr><th>${name}</th><th>Share</th><th>Growth</th></tr></thead>
        <tbody><tr><td>A</td><td>40%</td><td>5%</td></tr><tr><td>B</td><td>—</td><td>7%</td></tr></tbody></table>`;

    expect(collectReading(page(table('Region') + table('Product'))).map((chunk) => chunk.text)).toEqual([
      'A. Share: 40%. Growth: 5%.',
      'B. not given. 7%.',
      'A. Share: 40%. Growth: 5%.',
      'B. not given. 7%.',
    ]);
  });

  it('knows where on the page each spoken word stands', () => {
    const report = page('<p>  ▲ Strong <strong>growth</strong> ahead</p>');

    const chunk = collectReading(report)[0];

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

    const chunks = collectReading(page(`<p>${long}</p>`));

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
