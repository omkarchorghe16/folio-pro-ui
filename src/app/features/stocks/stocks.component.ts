import { latestAnalysis } from '../../core/ai/latest-analysis';
import { isWrittenToday } from '../../core/ai/written-today';
import { withoutProviderNames } from '../../core/ai/ai-failure-text';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap, tap } from 'rxjs';
import { FUNDAMENTAL_FILTERS, IDEA_MAX_LENGTH, SIZE_FILTER, ScreenerOptionGroup } from '../../core/screener/screener-options';
import { ScreenerFilters, ScreenerResult } from '../../core/screener/screener.models';
import { ScreenerService } from '../../core/screener/screener.service';
import {
  AI_PROVIDER_NAMES,
  AiProviderChoice,
  ResearchIndustry,
  ResearchMarket,
  ResearchSector,
} from '../../core/sectors/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { ScreenerTableComponent } from './screener-table.component';
import { MarketToggleComponent } from '../../shared/ui/market-toggle.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { lastMarket, rememberMarket } from '../../shared/state/market-memory';
import { RawResponseComponent } from '../../shared/components/raw-response/raw-response.component';

type TextFilter = Exclude<keyof ScreenerFilters, 'market'>;

const NO_FILTERS: ScreenerFilters = {
  market: 'US',
  sector: '',
  industry: '',
  marketCap: '',
  peRatio: '',
  roe: '',
  debtToEquity: '',
  dividendYield: '',
  revenueGrowth: '',
  profitMargin: '',
  idea: '',
};

/**
 * The stock screener: the user picks a market and filters (sector, industry, size and the main fundamentals) and asks
 * Gemini or Groq for stocks that fit. Saved lists of the same filters show at once; a provider is called only when the
 * user asks, because each call uses free quota.
 */
@Component({
  selector: 'app-stocks',
  standalone: true,
  imports: [MarketToggleComponent, RawResponseComponent, AppDatePipe, ShellComponent, AiProgressComponent, ScreenerTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stocks.component.html',
  styleUrl: './stocks.component.scss',
})
export class StocksComponent {
  readonly sizeFilter = SIZE_FILTER;
  readonly fundamentals: readonly ScreenerOptionGroup[] = FUNDAMENTAL_FILTERS;
  readonly ideaMaxLength = IDEA_MAX_LENGTH;
  readonly names = AI_PROVIDER_NAMES;

  readonly filters = signal<ScreenerFilters>(NO_FILTERS);
  readonly sectors = signal<ResearchSector[]>([]);
  readonly industries = signal<ResearchIndustry[]>([]);
  /** The saved or fresh list of the current filters. */
  readonly results = signal<ScreenerResult[]>([]);
  /** The filters the list on screen belongs to; others for a moment after a filter was changed. */
  private readonly listedFor = signal<ScreenerFilters | null>(null);
  /** Which request is waiting for a provider; null when none is. */
  readonly running = signal<AiProviderChoice | null>(null);
  readonly error = signal('');
  readonly catalogError = signal('');
  readonly loadingSaved = signal(false);

  readonly result = computed<ScreenerResult | undefined>(() => latestAnalysis(this.results()));
  readonly chosenCount = computed(() => {
    const { market: _market, ...rest } = this.filters();
    return Object.values(rest).filter((value) => value.trim()).length;
  });

  private readonly service = inject(ScreenerService);
  private readonly research = inject(SectorResearchService);
  private readonly features = inject(FeatureFlagsService);
  private readonly auth = inject(AuthService);
  /** True when the AI already answered these filters today: then only an admin can ask again. */
  readonly isBlocked = computed(
    () => !this.auth.isAdmin() && this.listedFor() === this.filters() && isWrittenToday(this.result()?.generatedAt),
  );
  /** The markets the person's role may use on this page. */
  readonly allowedMarkets = computed(() => this.features.enabledMarkets('stocks'));

  constructor() {
    const first = this.features.pickMarket<ResearchMarket>('stocks', lastMarket<ResearchMarket>('stocks', 'US', 'INDIA'), ['US', 'INDIA']);
    this.filters.set({ ...NO_FILTERS, market: first });
    this.loadSectors(first);
    // Saved lists follow the filters after a short pause; this never calls an AI provider.
    toObservable(this.filters)
      .pipe(
        debounceTime(300),
        tap(() => this.loadingSaved.set(true)),
        switchMap((filters) =>
          this.service.getSaved(filters).pipe(
            catchError(() => {
              this.error.set('The saved lists could not be loaded.');
              return of([] as ScreenerResult[]);
            }),
            tap(() => this.listedFor.set(filters)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((saved) => {
        this.loadingSaved.set(false);
        this.results.set(saved);
      });
  }

  setMarket(market: ResearchMarket): void {
    if (market === this.filters().market) {
      return;
    }
    rememberMarket('stocks', market);
    this.update({ market, sector: '', industry: '' });
    this.industries.set([]);
    this.loadSectors(market);
  }

  onChoice(key: TextFilter, event: Event): void {
    const value = (event.target as HTMLSelectElement | HTMLInputElement).value;
    if (key === 'sector') {
      this.update({ sector: value, industry: '' });
      this.loadIndustries(value);
      return;
    }
    this.update({ [key]: value });
  }

  reset(): void {
    this.filters.set({ ...NO_FILTERS, market: this.filters().market });
    this.industries.set([]);
    this.error.set('');
  }

  /**
   * Asks the AI services an admin switched on, in order; the new list replaces the saved one. A search started before the
   * saved list of changed filters was read (Enter in the text box) reads it first, and a list of today is shown instead.
   */
  search(): void {
    const choice: AiProviderChoice = 'AUTO';
    const filters = this.filters();
    if (this.running() || this.isBlocked()) {
      return;
    }
    this.error.set('');
    this.running.set(choice);
    const saved$ =
      this.auth.isAdmin() || this.listedFor() === filters
        ? of(this.results())
        : this.service.getSaved(filters).pipe(catchError(() => of([])));
    const list$ = saved$.pipe(
      map((saved) => latestAnalysis<ScreenerResult>(saved)),
      switchMap((saved) =>
        saved && !this.auth.isAdmin() && isWrittenToday(saved.generatedAt) ? of(saved) : this.service.screen(filters, choice),
      ),
    );
    list$.subscribe({
      next: (list) => {
        this.results.set([list]);
        this.listedFor.set(filters);
        this.running.set(null);
      },
      error: (failure: unknown) => {
        this.error.set(withoutProviderNames(researchErrorMessage(failure, 'The stocks could not be listed.')));
        this.running.set(null);
      },
    });
  }

  private update(change: Partial<ScreenerFilters>): void {
    this.filters.update((current) => ({ ...current, ...change }));
  }

  private loadSectors(market: ResearchMarket): void {
    this.catalogError.set('');
    this.research.listSectors(market).subscribe({
      next: (sectors) => this.sectors.set(sectors),
      error: () => {
        this.sectors.set([]);
        this.catalogError.set('The sector list could not be loaded, so only "Any sector" is offered.');
      },
    });
  }

  private loadIndustries(sectorName: string): void {
    const sector = this.sectors().find((candidate) => candidate.name === sectorName);
    this.industries.set([]);
    if (!sector) {
      return;
    }
    this.research.listIndustries(sector.id, this.filters().market).subscribe({
      next: (industries) => this.industries.set(industries),
      error: () => this.catalogError.set('The industry list could not be loaded.'),
    });
  }
}
