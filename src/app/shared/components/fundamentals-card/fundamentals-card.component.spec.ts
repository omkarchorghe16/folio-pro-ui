import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FundamentalsContent } from '../../../core/sectors/sector-research.models';
import { FundamentalsCardComponent } from './fundamentals-card.component';

const FUNDAMENTALS: FundamentalsContent = {
  asOf: 'FY2025',
  groups: [
    {
      name: 'Profitability',
      rating: 'STRONG',
      metrics: [
        { label: 'ROE', value: '150%', note: 'peers 20%' },
        { label: 'Net margin', value: '25%', note: null },
      ],
    },
    { name: 'Valuation', rating: '', metrics: [{ label: 'P/E', value: '30', note: null }] },
  ],
  assessment: 'Profitable and cash rich.',
};

function render(fundamentals: FundamentalsContent | null | undefined, title?: string): ComponentFixture<FundamentalsCardComponent> {
  const fixture = TestBed.createComponent(FundamentalsCardComponent);
  fixture.componentRef.setInput('fundamentals', fundamentals);
  if (title) {
    fixture.componentRef.setInput('title', title);
  }
  fixture.detectChanges();
  return fixture;
}

describe('FundamentalsCardComponent', () => {
  it('shows each group with its rating, its figures and the overall reading', () => {
    const root: HTMLElement = render(FUNDAMENTALS, 'Fundamentals: the numbers').nativeElement;

    expect(root.querySelector('h4')?.textContent).toBe('Fundamentals: the numbers');
    expect(root.textContent).toContain('Figures as of FY2025');
    expect(root.querySelectorAll('.group')).toHaveLength(2);
    expect(root.querySelector('.rating.strong')?.textContent).toBe('Strong');
    expect(root.textContent).toContain('ROE');
    expect(root.textContent!.replace(/\s+/g, ' ')).toContain('150% · peers 20%');
    expect(root.querySelector('.assessment')?.textContent).toBe('Profitable and cash rich.');
  });

  it('shows no rating chip for a group the model did not rate', () => {
    const root: HTMLElement = render(FUNDAMENTALS).nativeElement;

    expect(root.querySelectorAll('.rating')).toHaveLength(1);
  });

  it('shows nothing for an analysis saved before fundamentals existed', () => {
    expect((render(undefined).nativeElement as HTMLElement).querySelector('section')).toBeNull();
    expect((render(null).nativeElement as HTMLElement).querySelector('section')).toBeNull();
    expect((render({ asOf: null, groups: [], assessment: null }).nativeElement as HTMLElement).querySelector('section')).toBeNull();
  });
});
