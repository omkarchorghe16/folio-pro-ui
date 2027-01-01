import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FigureBarsComponent } from './figure-bars.component';
import { ReturnBarsComponent } from './return-bars.component';
import { RiskLadderComponent } from './risk-ladder.component';
import { VerdictDialsComponent } from './verdict-dials.component';
import { dialOf } from './verdict-scales';

function render<T>(component: Type<T>, inputs: Record<string, unknown>): HTMLElement {
  const fixture = TestBed.createComponent(component);
  Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
  fixture.detectChanges();
  return fixture.nativeElement;
}

const widths = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.bar')].map((bar) => bar.style.width);

describe('verdict dials', () => {
  it('turns the needle with the level and colours it by what it means for an investor', () => {
    expect(dialOf('Risk', 'risk', 'VERY_HIGH')).toMatchObject({ text: 'Very high', tone: 'bad', needle: 67.5 });
    expect(dialOf('Opportunity', 'quality', 'HIGH')).toMatchObject({ text: 'High', tone: 'good', needle: 60 });
  });

  it('shows an unknown level in words, without a needle', () => {
    const root = render(VerdictDialsComponent, { dials: [dialOf('Valuation', 'price', 'UNCLEAR')] });

    expect(root.textContent).toContain('Unclear');
    expect(root.querySelector('.needle')).toBeNull();
  });
});

describe('ReturnBarsComponent', () => {
  it('draws gains and losses from one zero line, each with its figure', () => {
    const rows = [
      { label: '1 year', values: [30] },
      { label: '5 years', values: [-10] },
      { label: '10 years', values: [null] },
    ];
    const root = render(ReturnBarsComponent, { rows });

    expect(widths(root)).toEqual(['75%', '25%']);
    expect(root.querySelector<HTMLElement>('.zero')?.style.left).toBe('25%');
    expect([...root.querySelectorAll('strong')].map((figure) => figure.textContent)).toEqual(['+30%', '-10%', '—']);
    expect(root.querySelector('.legend')).toBeNull();
  });

  it('names the series when there are two', () => {
    const root = render(ReturnBarsComponent, { rows: [{ label: '1 year', values: [30, 20] }], series: ['Fund', 'Index'] });

    expect(root.querySelector('.legend')?.textContent).toMatch(/Fund\s*Index/);
  });
});

describe('FigureBarsComponent', () => {
  it('measures each bar against the largest and draws none for a missing figure', () => {
    const rows = [
      { label: 'A', text: '20x', value: 20 },
      { label: 'B', text: '10x', value: 10 },
      { label: 'C', text: 'Loss-making', value: null },
    ];
    const root = render(FigureBarsComponent, { rows });

    expect(widths(root)).toEqual(['100%', '50%']);
    expect(root.textContent).toContain('Loss-making');
  });
});

describe('RiskLadderComponent', () => {
  it('counts the levels and puts the highest risk first', () => {
    const risks = [
      { title: 'Currency', level: 'LOW', detail: null },
      { title: 'Debt', level: 'HIGH', detail: 'Much of it.' },
      { title: 'Unrated', level: '', detail: null },
    ];
    const root = render(RiskLadderComponent, { risks });

    expect(root.querySelector('app-split-strip')?.textContent).toMatch(/1 high\s*1 low/);
    expect([...root.querySelectorAll('.ipo-ai-list .head')].map((head) => head.textContent?.trim().split(' ')[0])).toEqual([
      'Debt',
      'Currency',
      'Unrated',
    ]);
  });
});
