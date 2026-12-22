import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectorAnalyses, SectorAnalysis } from '../../core/sectors/sector-research.models';
import { ANALYSIS_POLL_MILLISECONDS } from '../../core/sectors/sector-research.service';
import { SectorDetailComponent } from './sector-detail.component';

const URL = '/api/research/sectors/7/analyses';
const READ = `${URL}?market=US`;

const analysis: SectorAnalysis = {
  provider: 'GEMINI',
  model: 'test-model',
  generatedAt: '2026-11-29T10:00:00Z',
  content: {
    summary: 'Banks lend money.',
    businessModel: null,
    keyMetrics: [],
    marketSize: { unit: null, points: [] },
    segments: [],
    industries: [],
    valueChain: [],
    companies: [],
    growthDrivers: [],
    risks: [],
    swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
    developments: [],
    competition: null,
    outlook: null,
  },
};

function state(changes: Partial<SectorAnalyses> = {}): SectorAnalyses {
  return {
    sectorId: 7,
    sectorName: 'Banking',
    description: null,
    market: 'US',
    analyses: [],
    pending: [],
    failures: [],
    providers: [],
    ...changes,
  };
}

describe('SectorDetailComponent', () => {
  let fixture: ComponentFixture<SectorDetailComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SectorDetailComponent);
    fixture.componentRef.setInput('market', 'US');
    fixture.componentRef.setInput('sector', { id: 7, name: 'Banking', description: null, builtIn: true, savedProviders: [] });
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  function click(label: string): void {
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    buttons.find((button) => button.textContent?.replace(/\s+/g, ' ').includes(label))?.click();
    fixture.detectChanges();
  }

  it('shows a saved analysis without calling AI', () => {
    http.expectOne(READ).flush(state({ analyses: [analysis] }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Banks lend money.');
  });

  it('does not call an AI provider when a sector with nothing saved opens, and asks when the button is pressed', () => {
    http.expectOne(READ).flush(state());
    fixture.detectChanges();

    // Nothing else is sent: http.verify() in afterEach fails on any request made by itself.
    expect(fixture.nativeElement.textContent).toContain('Press Analyse with Gemini');
    expect(fixture.nativeElement.textContent).toContain('nothing is asked until you do');

    click('Analyse with Gemini');
    const request = http.expectOne(`${URL}?market=US&provider=GEMINI`);
    expect(request.request.method).toBe('POST');
    request.flush(state({ pending: ['GEMINI'] }));

    vi.advanceTimersByTime(ANALYSIS_POLL_MILLISECONDS);
    http.expectOne(READ).flush(state({ analyses: [analysis] }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Banks lend money.');
  });

  it('asks Groq only when it is picked and has nothing saved', () => {
    http.expectOne(READ).flush(state({ analyses: [analysis] }));
    fixture.detectChanges();

    click('Groq analysis');

    http.expectOne(`${URL}?market=US&provider=GROQ`).flush(state({ analyses: [analysis] }));
  });

  it('fetches a new analysis from the shown provider', () => {
    http.expectOne(READ).flush(state({ analyses: [analysis] }));
    fixture.detectChanges();

    click('Fetch new');

    http
      .expectOne(`${URL}?market=US&provider=GEMINI`)
      .flush({ detail: 'Gemini analysis was just fetched; wait a moment.' }, { status: 429, statusText: 'Too Many Requests' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('wait a moment');
    expect(fixture.nativeElement.textContent).toContain('Banks lend money.');
  });

  it('shows the extra sections of an analysis that has them', () => {
    const content = {
      ...analysis.content,
      competition: {
        countries: [],
        resourceControl: [],
        globalComparison: null,
        concentration: null,
        competitors: [],
        fiveForces: [{ force: 'RIVALRY' as const, rating: 'HIGH' as const, reason: 'Price wars' }],
        profitability: [],
        costStructure: [],
        pricingPower: null,
      },
      outlook: {
        lifeCycle: null,
        demandDrivers: [],
        regulation: [],
        regulators: [],
        opportunities: [],
        cyclePosition: null,
        riskMap: [{ risk: 'Interest rates', level: 'HIGH' as const, detail: null }],
        verdict: null,
      },
      stocks: [
        {
          name: 'Big Bank',
          symbol: 'BIG',
          capSize: 'LARGE' as const,
          sector: 'Banks',
          weightPercent: 12,
          marketCap: '$500B',
          peRatio: '11',
          returnOnEquity: '14%',
          revenueGrowth: '6%',
          dividendYield: '2%',
        },
      ],
    };
    http.expectOne(READ).flush(state({ analyses: [{ ...analysis, content }] }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Price wars');
    expect(fixture.nativeElement.textContent).toContain('Interest rates');
    expect(fixture.nativeElement.textContent).toContain('Big Bank');
    expect(fixture.nativeElement.textContent).not.toContain('lacks the competition');
  });

  it('shows an analysis while it is being written, without calling it saved or incomplete', () => {
    const draft = { ...analysis, model: 'still writing', generatedAt: null };
    http.expectOne(READ).flush(state({ analyses: [draft], pending: ['GEMINI'] }));
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Banks lend money.');
    expect(text).toContain('is writing it now');
    expect(text).not.toContain('Last updated');
    expect(text).not.toContain('This analysis lacks');

    vi.advanceTimersByTime(ANALYSIS_POLL_MILLISECONDS);
    http.expectOne(READ).flush(state({ analyses: [analysis] }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Last updated');
  });

  it('shows how old the shown analysis is', () => {
    const generatedAt = new Date(Date.now() - 15 * 86_400_000).toISOString();
    http.expectOne(READ).flush(state({ analyses: [{ ...analysis, generatedAt }] }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('2 weeks old · Getting old');
    expect(fixture.nativeElement.textContent).toContain('Last updated');
  });

  it('opens an industry card only when the sector has an industry of that name', () => {
    const industries = ['Foundries', 'Unlisted'].map((name) => ({
      name,
      description: null,
      growthPercent: null,
      outlook: 'NEUTRAL' as const,
    }));
    fixture.componentRef.setInput('industryNames', ['Foundries']);
    const opened: string[] = [];
    fixture.componentInstance.openIndustry.subscribe((name) => opened.push(name));
    http.expectOne(READ).flush(state({ analyses: [{ ...analysis, content: { ...analysis.content, industries } }] }));
    fixture.detectChanges();

    click('Foundries');

    expect(opened).toEqual(['Foundries']);
    expect(fixture.nativeElement.querySelectorAll('.industry-link')).toHaveLength(1);
  });

  it('warns about a ticker that belongs to another company', () => {
    const companies = [
      { name: 'SkyWater', symbol: 'SKYW', role: null },
      { name: 'GlobalFoundries', symbol: 'GFS', role: null },
    ];
    const tickerChecks = [
      { name: 'SkyWater', symbol: 'SKYW', status: 'OTHER_COMPANY' as const, listedName: 'SkyWest, Inc.' },
      { name: 'GlobalFoundries', symbol: 'GFS', status: 'MATCH' as const, listedName: 'GlobalFoundries Inc.' },
    ];
    http.expectOne(READ).flush(
      state({
        analyses: [{ ...analysis, content: { ...analysis.content, companies }, tickerChecks }],
      }),
    );
    fixture.detectChanges();

    const badges = Array.from(fixture.nativeElement.querySelectorAll('.ticker-check'), (badge) =>
      (badge as Element).textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(badges).toEqual(['⚠Listed as SkyWest, Inc.', '✓Matches the symbol list']);
  });

  it('does not ask again by itself after a failure', () => {
    http.expectOne(READ).flush(state({ failures: [{ provider: 'GEMINI', message: 'Gemini request failed' }] }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Gemini request failed');
  });
});
