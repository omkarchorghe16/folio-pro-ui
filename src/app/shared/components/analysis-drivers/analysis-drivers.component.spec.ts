import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AnalysisDriver, AnalysisDriversComponent } from './analysis-drivers.component';

function render(drivers: AnalysisDriver[]): HTMLElement {
  const fixture = TestBed.createComponent(AnalysisDriversComponent);
  fixture.componentRef.setInput('drivers', drivers);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('AnalysisDriversComponent', () => {
  it('marks a tailwind green, a headwind red and a neutral driver yellow, each with its word', () => {
    const root = render([
      { title: 'AI demand', effect: 'TAILWIND', impact: 'HIGH', detail: 'More orders.' },
      { title: 'Tariffs', effect: 'HEADWIND', impact: 'LOW', detail: null },
      { title: 'Rates', effect: 'NEUTRAL', impact: 'MEDIUM', detail: null },
    ]);

    expect([...root.querySelectorAll('li')].map((row) => row.dataset['tone'])).toEqual(['good', 'bad', 'mid']);
    expect([...root.querySelectorAll('.side h4')].map((heading) => heading.textContent)).toEqual([
      '▲ Tailwinds',
      '▼ Headwinds',
      '● Neutral',
    ]);
    expect(root.textContent).toContain('High impact');
    expect(root.querySelectorAll('.note')).toHaveLength(1);
  });

  it('shows nothing without drivers', () => {
    expect(render([]).querySelector('section')).toBeNull();
  });
});
