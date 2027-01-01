import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { ScreenerResult } from '../../core/screener/screener.models';
import { ScreenerService } from '../../core/screener/screener.service';
import { SectorResearchService } from '../../core/sectors/sector-research.service';
import { signInAs } from '../../core/auth/sign-in-as.testing';
import { StocksComponent } from './stocks.component';

function result(provider: 'GEMINI' | 'GROQ' = 'GEMINI'): ScreenerResult {
  return {
    market: 'US',
    provider,
    model: 'test-model',
    generatedAt: '2026-12-10T10:00:00Z',
    content: {
      summary: 'Large software companies.',
      notes: 'Figures are estimates.',
      stocks: [
        {
          symbol: 'MSFT',
          name: 'Microsoft',
          sector: 'Technology',
          industry: 'Software',
          marketCap: '3.1T',
          peRatio: 33.5,
          roePercent: 35,
          debtToEquity: 0.4,
          dividendYield: 0.8,
          reason: 'High returns.',
        },
        {
          symbol: 'ADBE',
          name: 'Adobe',
          sector: 'Technology',
          industry: 'Software',
          marketCap: '200B',
          peRatio: null,
          roePercent: null,
          debtToEquity: null,
          dividendYield: null,
          reason: '',
        },
      ],
    },
  };
}

describe('StocksComponent', () => {
  const getSaved = vi.fn();
  const screen = vi.fn();
  const listSectors = vi.fn();
  const listIndustries = vi.fn();
  let fixture: ComponentFixture<StocksComponent>;
  let page: HTMLElement;

  async function render(): Promise<void> {
    TestBed.configureTestingModule({
      imports: [StocksComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ScreenerService, useValue: { getSaved, screen } },
        { provide: SectorResearchService, useValue: { listSectors, listIndustries } },
      ],
    });
    fixture = TestBed.createComponent(StocksComponent);
    page = fixture.nativeElement as HTMLElement;
    await settle();
  }

  /** Runs the 300 ms pause before the saved lists are read, then renders. */
  async function settle(): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(350);
    fixture.detectChanges();
  }

  const text = () => page.textContent!.replace(/\s+/g, ' ');
  const select = (label: string): HTMLSelectElement =>
    [...page.querySelectorAll('label')].find((item) => item.textContent!.trim().startsWith(label))!.querySelector('select')!;
  const choose = async (label: string, value: string): Promise<void> => {
    const control = select(label);
    control.value = value;
    control.dispatchEvent(new Event('change'));
    await settle();
  };
  const click = (label: string): void => {
    [...page.querySelectorAll<HTMLElement>('button')].find((button) => button.textContent!.replace(/\s+/g, ' ').includes(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    getSaved.mockReset().mockReturnValue(of([]));
    screen.mockReset().mockReturnValue(of(result()));
    listSectors.mockReset().mockReturnValue(of([{ id: 4, name: 'Technology', description: null, builtIn: true, savedProviders: [] }]));
    listIndustries.mockReset().mockReturnValue(of([{ id: 9, name: 'Software', description: null, builtIn: true, savedProviders: [] }]));
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it('is the Stock screener with no static figures, and asks nothing of an AI on open', async () => {
    await render();

    expect(page.querySelector('h1')!.textContent).toBe('Stock screener');
    expect(text()).not.toContain('Technology outperforms');
    expect(text()).not.toContain('43 stocks');
    expect(text()).toContain('No list yet for these filters');
    expect(screen).not.toHaveBeenCalled();
    expect(getSaved).toHaveBeenCalledTimes(1);
  });

  it('offers the sectors of the catalog and the main fundamentals as drop-downs', async () => {
    await render();

    expect([...select('Sector').options].map((option) => option.textContent!.trim())).toEqual(['Any sector', 'Technology']);
    for (const label of ['Market cap', 'P/E ratio', 'ROE', 'Debt ratio', 'Dividend yield', 'Revenue growth', 'Net profit margin']) {
      expect(select(label)).toBeTruthy();
    }
    expect(select('Industry').disabled).toBe(true);
  });

  it('loads the industries of the chosen sector and clears the industry when the sector changes', async () => {
    await render();

    await choose('Sector', 'Technology');
    expect(listIndustries).toHaveBeenCalledWith(4, 'US');
    expect(select('Industry').disabled).toBe(false);
    await choose('Industry', 'Software');
    expect(fixture.componentInstance.filters().industry).toBe('Software');

    await choose('Sector', '');
    expect(fixture.componentInstance.filters().industry).toBe('');
    expect(select('Industry').disabled).toBe(true);
  });

  it('shows a saved list with a dash for each figure the AI did not know, and a notice about estimates', async () => {
    getSaved.mockReturnValue(of([result()]));
    await render();

    expect(text()).toContain('Gemini (test-model)');
    expect(text()).toContain('AI estimates');
    expect(text()).toContain('Large software companies.');
    const rows = [...page.querySelectorAll('tbody tr')].map((row) => row.textContent!.replace(/\s+/g, ' '));
    expect(rows[0]).toContain('MSFT');
    expect(rows[0]).toContain('33.5');
    expect(rows[0]).toContain('35%');
    expect(rows[1]).toContain('ADBE');
    expect(rows[1].match(/—/g)!.length).toBe(5);
    expect(page.querySelectorAll('app-add-to-watchlist').length).toBe(2);
  });

  it('asks the chosen AI with the chosen filters, shows progress, then the list', async () => {
    const answer = new Subject<ScreenerResult>();
    screen.mockReturnValue(answer);
    await render();
    await choose('P/E ratio', 'Under 25');
    await choose('ROE', 'Above 15%');

    click('Search with AI');

    expect(screen).toHaveBeenCalledWith(expect.objectContaining({ market: 'US', peRatio: 'Under 25', roe: 'Above 15%' }), 'AUTO');
    expect(text()).toContain('Asking the AI for stocks that fit');
    expect(
      [...page.querySelectorAll<HTMLButtonElement>('button')]
        .filter((button) => button.textContent!.includes('AI'))
        .every((button) => button.disabled),
    ).toBe(true);

    answer.next(result('GROQ'));
    fixture.detectChanges();

    expect(text()).not.toContain('Asking the AI for stocks that fit');
    expect(text()).toContain('Groq (test-model)');
    expect(page.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('does not search again with filters the AI answered today, until a filter changes', async () => {
    getSaved.mockReturnValue(of([{ ...result(), generatedAt: new Date().toISOString() }]));
    await render();
    const button = () => [...page.querySelectorAll('button')].find((item) => item.textContent!.includes('Search with AI'))!;

    expect(button().disabled).toBe(true);
    expect(text()).toContain('already answered these filters today');

    getSaved.mockReturnValue(of([]));
    await choose('ROE', 'Above 15%');
    expect(button().disabled).toBe(false);
  });

  it('a search started before the saved list was read shows the list of today instead of asking', async () => {
    await render();
    getSaved.mockReturnValue(of([{ ...result(), generatedAt: new Date().toISOString() }]));
    const control = select('ROE');
    control.value = 'Above 15%';
    control.dispatchEvent(new Event('change'));
    click('Search with AI');

    expect(screen).not.toHaveBeenCalled();
    expect(page.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('lets an admin search again on the same day', async () => {
    signInAs('ADMIN');
    getSaved.mockReturnValue(of([{ ...result(), generatedAt: new Date().toISOString() }]));
    await render();
    click('Search with AI');

    expect(screen).toHaveBeenCalledOnce();
  });

  it('Search with AI tries Gemini first, then Groq', async () => {
    await render();

    click('Search with AI');

    expect(screen).toHaveBeenCalledWith(expect.objectContaining({ market: 'US' }), 'AUTO');
  });

  it('shows the reason when the AI cannot answer, and lets the user try again', async () => {
    screen.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            error: { detail: 'Gemini reached its free limit; try again in 4 minutes.' },
          }),
      ),
    );
    await render();

    click('Search with AI');

    expect(page.querySelector('[role="alert"]')!.textContent).toContain('The AI service reached its free limit');
    expect(
      [...page.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent!.includes('Search with AI'))!.disabled,
    ).toBe(false);
  });

  it('switching the market clears the sector and reloads the sector list', async () => {
    await render();
    await choose('Sector', 'Technology');

    click('India');
    await settle();

    expect(listSectors).toHaveBeenLastCalledWith('INDIA');
    expect(fixture.componentInstance.filters()).toEqual(expect.objectContaining({ market: 'INDIA', sector: '', industry: '' }));
  });

  it('says so when the saved lists or the sector catalog cannot be loaded', async () => {
    listSectors.mockReturnValue(throwError(() => new Error('down')));
    getSaved.mockReturnValue(throwError(() => new Error('down')));
    await render();

    expect(text()).toContain('The sector list could not be loaded');
    expect(text()).toContain('The saved lists could not be loaded.');
  });
});
