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
const NEWS: AnalysisNewsItem = { date: '2026-12-18', headline: 'Chip launch', publisher: 'Reuters', url: 'https://news.example/a' };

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
    expect(Array.from(root.querySelectorAll('tbody td')).map((cell) => cell.textContent)).toEqual(['Steel', '40%', 'Coal', '—']);
  });

  it('shows news as links that open in a new tab without giving the page access', () => {
    const link = render([], [NEWS]).querySelector('a') as HTMLAnchorElement;

    expect(link.getAttribute('href')).toBe('https://news.example/a');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.textContent).toBe('Chip launch');
  });

  it('shows nothing when there are no sections and no news', () => {
    expect(render([], []).querySelector('section')).toBeNull();
  });
});
