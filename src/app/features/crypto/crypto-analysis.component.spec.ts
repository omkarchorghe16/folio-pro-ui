import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { AiProvidersService } from '../../core/ai/ai-providers.service';
import { CryptoAnalyses, CryptoAnalysisContent } from '../../core/crypto/crypto.models';
import { CryptoAnalysisService } from '../../core/crypto/crypto-analysis.service';
import { CryptoAnalysisComponent } from './crypto-analysis.component';

const content: CryptoAnalysisContent = {
  summary: 'Solana is a fast layer 1 network.',
  whatItIs: 'A blockchain.',
  useCases: ['Payments'],
  stats: [{ label: 'Rank', value: '5', note: 'as of 2025' }],
  technology: [],
  tokenomics: null,
  coins: [],
  performance: { asOf: '2025', returns: [{ period: '1y', percent: null }], risk: [], notes: null },
  drivers: [],
  risks: [{ title: 'Outages', level: 'HIGH', detail: null }],
  competitors: [],
  developments: [],
  regulation: null,
  security: null,
  verdict: null,
  notes: 'Estimates only.',
};

function state(extra: Partial<CryptoAnalyses> = {}): CryptoAnalyses {
  return {
    kind: 'COIN',
    name: 'Solana',
    symbol: 'SOL',
    analyses: [],
    pending: [],
    failures: [],
    providers: [
      { provider: 'GEMINI', configured: true },
      { provider: 'GROQ', configured: true },
    ],
    ...extra,
  };
}

describe('CryptoAnalysisComponent', () => {
  const getAnalyses = vi.fn();
  const requestAnalysis = vi.fn();
  const watchPending = vi.fn();
  let fixture: ComponentFixture<CryptoAnalysisComponent>;

  function render(offered: ('GEMINI' | 'GROQ' | 'CLAUDE')[] = ['GEMINI', 'GROQ']): HTMLElement {
    TestBed.configureTestingModule({
      imports: [CryptoAnalysisComponent],
      providers: [
        provideRouter([]),
        { provide: CryptoAnalysisService, useValue: { getAnalyses, requestAnalysis, watchPending } },
        { provide: AiProvidersService, useValue: { providers: signal(offered) } },
      ],
    });
    fixture = TestBed.createComponent(CryptoAnalysisComponent);
    fixture.componentRef.setInput('kind', 'COIN');
    fixture.componentRef.setInput('name', 'Solana');
    fixture.componentRef.setInput('symbol', 'SOL');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');
  const click = (page: HTMLElement, label: string): void => {
    [...page.querySelectorAll<HTMLElement>('button')].find((button) => button.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    getAnalyses.mockReset();
    requestAnalysis.mockReset();
    watchPending.mockReset();
  });

  it('shows a loading indicator until the saved analysis arrives, then the analysis', () => {
    const saved$ = new Subject<CryptoAnalyses>();
    getAnalyses.mockReturnValue(saved$);
    const page = render();

    expect(page.querySelector('app-ai-progress')).not.toBeNull();
    expect(text(page)).toContain('Loading the saved analysis');

    saved$.next(state({ analyses: [{ provider: 'GEMINI', model: 'm', generatedAt: new Date().toISOString(), content }] }));
    fixture.detectChanges();

    expect(page.querySelector('app-ai-progress')).toBeNull();
    expect(text(page)).toContain('Solana is a fast layer 1 network.');
    expect(text(page)).toContain('Outages');
    expect(text(page)).toContain('Estimates only.');
  });

  it('does not call a provider when opened with nothing saved, and says how to write one', () => {
    getAnalyses.mockReturnValue(of(state()));
    const page = render();

    expect(requestAnalysis).not.toHaveBeenCalled();
    expect(text(page)).toContain('No analysis is saved for this coin');
  });

  it('shows progress while the request is sent and while the provider writes, and disables the buttons', () => {
    getAnalyses.mockReturnValue(of(state()));
    const sent$ = new Subject<CryptoAnalyses>();
    requestAnalysis.mockReturnValue(sent$);
    watchPending.mockReturnValue(new Subject<CryptoAnalyses>());
    const page = render();

    click(page, 'Fetch AI');

    expect(text(page)).toContain('Asking the AI to write the analysis');
    expect([...page.querySelectorAll('button')].filter((button) => button.disabled).length).toBeGreaterThan(0);
    expect(requestAnalysis).toHaveBeenCalledWith(expect.objectContaining({ kind: 'COIN', symbol: 'SOL' }), 'AUTO');

    sent$.next(state({ pending: ['GEMINI'] }));
    fixture.detectChanges();

    expect(text(page)).toContain('The AI is writing the analysis');
    expect(text(page)).not.toContain('Asking Gemini');
  });

  it('shows why a request failed and lets the user try again', () => {
    getAnalyses.mockReturnValue(of(state({ failures: [{ provider: 'GEMINI', message: 'Gemini reached its free limit' }] })));
    const page = render();

    expect(page.querySelector('[role="alert"]')!.textContent).toContain('The AI service reached its free limit');
  });

  it('has one Fetch AI button and leaves the choice of AI service to the admin', () => {
    getAnalyses.mockReturnValue(of(state()));
    const buttons = [...render().querySelectorAll('button')].map((button) => button.textContent!.trim());

    expect(buttons).toContain('Fetch AI');
    expect(buttons.some((label) => /Gemini|Groq|Claude/.test(label))).toBe(false);
  });
});
