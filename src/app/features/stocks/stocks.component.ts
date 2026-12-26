import { AiProvidersService } from '../../core/ai/ai-providers.service';
import { AiProviderNameComponent } from '../../shared/ui/ai-provider-name.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { FUNDAMENTAL_FILTERS, IDEA_MAX_LENGTH, SIZE_FILTER, ScreenerOptionGroup } from '../../core/screener/screener-options';
import { ScreenerFilters, ScreenerResult } from '../../core/screener/screener.models';
import { ScreenerService } from '../../core/screener/screener.service';
import {
  AI_PROVIDER_NAMES,
  AiProvider,
  AiProviderChoice,
  ResearchIndustry,
  ResearchMarket,
  ResearchSector,
} from '../../core/sectors/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { ScreenerTableComponent } from './screener-table.component';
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
  imports: [RawResponseComponent, AiProviderNameComponent, AppDatePipe, ShellComponent, AiProgressComponent, ScreenerTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stocks.component.html',
  styleUrl: './stocks.component.scss',
})
export class StocksComponent {
  readonly sizeFilter = SIZE_FILTER;
  readonly fundamentals: readonly ScreenerOptionGroup[] = FUNDAMENTAL_FILTERS;
  readonly ideaMaxLength = IDEA_MAX_LENGTH;
  readonly providers = inject(AiProvidersService).providers;
  readonly names = AI_PROVIDER_NAMES;

  readonly filters = signal<ScreenerFilters>(NO_FILTERS);
  readonly sectors = signal<ResearchSector[]>([]);
  readonly industries = signal<ResearchIndustry[]>([]);
  /** The saved or fresh lists of the current filters, one per provider. */
  readonly results = signal<ScreenerResult[]>([]);
  readonly picked = signal<AiProvider | null>(null);
  /** Which request is waiting for a provider; null when none is. */
  readonly running = signal<AiProviderChoice | null>(null);
  readonly error = signal('');
  readonly catalogError = signal('');
  readonly loadingSaved = signal(false);

  readonly result = computed<ScreenerResult | undefined>(() => {
    const offered = this.results().filter((candidate) => this.providers().includes(candidate.provider));
    return offered.find((candidate) => candidate.provider === this.picked()) ?? offered[0];
  });
  readonly chosenCount = computed(() => {
    const { market: _market, ...rest } = this.filters();
    return Object.values(rest).filter((value) => value.trim()).length;
  });

  private readonly service = inject(ScreenerService);
  private readonly research = inject(SectorResearchService);
  private readonly features = inject(FeatureFlagsService);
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
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((saved) => {
        this.loadingSaved.set(false);
        this.results.set(saved);
        this.picked.set(null);
      });
  }

  isPicked(provider: AiProvider): boolean {
    return this.result()?.provider === provider;
  }

  hasResult(provider: AiProvider): boolean {
    return this.results().some((candidate) => candidate.provider === provider);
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

  /** Asks the AI; the first provider that answers wins when the choice is AUTO. */
  search(choice: AiProviderChoice): void {
    if (this.running()) {
      return;
    }
    this.error.set('');
    this.running.set(choice);
    this.service.screen(this.filters(), choice).subscribe({
      next: (fresh) => {
        this.results.update((all) => [...all.filter((saved) => saved.provider !== fresh.provider), fresh]);
        this.picked.set(fresh.provider);
        this.running.set(null);
      },
      error: (failure: unknown) => {
        this.error.set(researchErrorMessage(failure, 'The stocks could not be listed.'));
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
