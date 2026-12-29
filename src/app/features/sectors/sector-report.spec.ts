import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SectorAnalysisContent } from '../../core/sectors/sector-research.models';
import { SectorMenuComponent } from './sector-menu.component';
import { printAs, toPdfFileName } from './sector-pdf';
import { listSections } from './sector-sections';

const content: SectorAnalysisContent = {
  summary: 'Banks lend money',
  businessModel: null,
  keyMetrics: [],
  marketSize: { unit: null, points: [] },
  segments: [],
  industries: [],
  valueChain: [],
  companies: [{ name: 'Sample', symbol: null, role: null }],
  growthDrivers: [],
  risks: [],
  swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
  developments: [],
  competition: null,
  outlook: null,
};

describe('report sections', () => {
  it('lists only the sections that have something to show', () => {
    expect(listSections(content).map((section) => section.label)).toEqual(['Overview', 'Companies']);
  });

  it('lists the verdict right after the overview, and no outlook when it holds nothing else', () => {
    const verdict = {
      attractiveness: 'HIGH',
      competitiveIntensity: 'LOW',
      longTermOpportunity: 'HIGH',
      biggestDriver: null,
      biggestRisk: null,
      reasoning: null,
    } as const;
    const outlook = {
      lifeCycle: null,
      cyclePosition: null,
      demandDrivers: [],
      regulation: [],
      regulators: [],
      opportunities: [],
      riskMap: [],
      verdict,
    };

    expect(listSections({ ...content, outlook }).map((section) => section.label)).toEqual(['Overview', 'Verdict', 'Companies']);
  });
});

describe('section menu', () => {
  const sections = [
    { id: 'one', label: 'One' },
    { id: 'two', label: 'Two' },
  ];
  let fixture: ComponentFixture<SectorMenuComponent>;
  let targets: HTMLElement[] = [];

  function create(tops: number[]): void {
    targets = sections.map((section, index) => {
      const element = document.createElement('section');
      element.id = section.id;
      element.getBoundingClientRect = () => ({ top: tops[index] }) as DOMRect;
      document.body.append(element);
      return element;
    });
    fixture = TestBed.createComponent(SectorMenuComponent);
    fixture.componentRef.setInput('sections', sections);
    fixture.detectChanges();
  }

  afterEach(() => targets.forEach((target) => target.remove()));

  function marked(): string | undefined {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('[aria-current="true"]')?.textContent.trim();
  }

  it('marks the section that was scrolled to', () => {
    const tops = [0, 900];
    create(tops);
    window.dispatchEvent(new Event('scroll'));
    expect(marked()).toBe('One');

    tops[0] = -800;
    tops[1] = 100;
    window.dispatchEvent(new Event('scroll'));

    expect(marked()).toBe('Two');
  });

  it('jumps to a picked section and focuses it', () => {
    create([0, 900]);
    targets[1].scrollIntoView = vi.fn();

    fixture.nativeElement.querySelectorAll('button')[1].click();

    expect(targets[1].scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(targets[1]);
    expect(marked()).toBe('Two');
  });
});

describe('PDF download', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('names the file after the sector, market, provider and date', () => {
    expect(toPdfFileName('Consumer Durables & Electronics', 'US', 'Gemini', '2026-11-29T22:00:00Z')).toBe(
      'Consumer-Durables-Electronics_US_Gemini_2026-11-29',
    );
  });

  it('prints under that name and then restores the page title', () => {
    document.title = 'Sectors';
    let printedTitle = '';
    vi.stubGlobal('print', () => (printedTitle = document.title));

    printAs('Banking_US');
    window.dispatchEvent(new Event('afterprint'));

    expect(printedTitle).toBe('Banking_US');
    expect(document.title).toBe('Sectors');
  });
});
