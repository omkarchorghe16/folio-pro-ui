import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AnalysisNewsItem, AnalysisSection } from '../../../core/sectors/sector-research.models';
import { AnalysisSectionsComponent } from './analysis-sections.component';

const SECTION: AnalysisSection = {
  title: 'Raw materials',
  text: 'Steel and coal.',
  bullets: ['Steel 40%'],
  columns: ['Material', 'Share'],
  rows: [{ cells: ['Steel', '40%'] }, { cells: ['Coal', ''] }],
};
const NEWS: AnalysisNewsItem = { date: '2026-12-18', headline: 'Chip launch', publisher: 'Reuters' };

function render(sections: AnalysisSection[], news: AnalysisNewsItem[]): HTMLElement {
  const fixture: ComponentFixture<AnalysisSectionsComponent> = TestBed.createComponent(AnalysisSectionsComponent);
  fixture.componentRef.setInput('sections', sections);
  fixture.componentRef.setInput('news', news);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('AnalysisSectionsComponent', () => {
  it('shows each section with its text, bullets and table, and a dash for an empty cell', () => {
    const root = render([SECTION], []);

    expect(root.querySelector('h4')?.textContent).toBe('Raw materials');
    expect(root.textContent).toContain('Steel and coal.');
    expect(root.querySelectorAll('li')).toHaveLength(1);
    expect(Array.from(root.querySelectorAll('th')).map((cell) => cell.textContent)).toEqual(['Material', 'Share']);
    expect(Array.from(root.querySelectorAll('tbody td')).map((cell) => cell.textContent!.trim())).toEqual(['Steel', '40%', 'Coal', '—']);
  });

  it('colours strengths, weaknesses and the rating words of a table', () => {
    const root = render(
      [
        { ...SECTION, title: 'Strengths' },
        { title: 'News effect', text: '', bullets: [], columns: ['Item', 'Effect'], rows: [{ cells: ['Tariffs', 'NEGATIVE'] }] },
      ],
      [],
    );

    expect(root.querySelector('app-point-cards')?.getAttribute('data-kind')).toBe('good');
    expect(root.querySelector<HTMLElement>('.tone-chip')?.dataset['tone']).toBe('bad');
    expect(root.querySelectorAll('.tone-chip')).toHaveLength(1);
  });

  it('shows news as plain text with its publisher and date, and no link', () => {
    const root = render([], [NEWS]);

    expect(root.textContent).toContain('Chip launch');
    expect(root.textContent).toContain('Reuters');
    expect(root.textContent).toContain('2026-12-18');
    expect(root.querySelector('a')).toBeNull();
  });

  it('shows only the parts of the asked reading stage', () => {
    const fixture = TestBed.createComponent(AnalysisSectionsComponent);
    fixture.componentRef.setInput('sections', [SECTION, { ...SECTION, title: 'Business risks' }]);
    fixture.componentRef.setInput('stage', 'risk');
    fixture.detectChanges();

    const headings: Element[] = Array.from(fixture.nativeElement.querySelectorAll('h4'));
    expect(headings.map((heading) => heading.textContent)).toEqual(['Business risks']);
  });

  it('shows nothing when there are no sections and no news', () => {
    expect(render([], []).querySelector('section')).toBeNull();
  });
});
