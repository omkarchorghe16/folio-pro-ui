import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of } from 'rxjs';
import { apiErrorMessage } from '../../core/http/api-error';
import { Currency, PortfolioEntriesSummary, currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { PortfolioEntriesService } from '../../core/portfolio/portfolio-entries.service';
import { PortfolioValueSourcesService } from '../../core/portfolio/portfolio-value-sources.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { HeldAssetType, HeldFunds, ValueSources, applyHoldings } from './portfolio-valuation';
import { HoldingsState } from './sector-allocation-calculations';
import { currentUserId } from '../../core/auth/current-user';

export const MARKETS: readonly WatchlistMarket[] = ['US', 'India'];

export const HELD_NAMES: Readonly<Record<HeldAssetType, string>> = { STOCKS: 'Stocks', ETFS: 'ETFs', MUTUAL_FUNDS: 'Mutual funds' };

/** One country's portfolio as a page shows it. */
export interface CountryPortfolio {
  market: WatchlistMarket;
  currency: Currency;
  loading: boolean;
  error: string;
  /** Whether entries were saved in this visit, for the confirmation. */
  saved: boolean;
  /** Null until both the typed amounts and the holdings are known. */
  summary: PortfolioEntriesSummary | null;
  sources: ValueSources;
  /** What the user should know about where the amounts come from. */
  notes: string[];
}

interface Loaded {
  loading: boolean;
  error: string;
  saved: boolean;
  summary: PortfolioEntriesSummary | null;
  manualTypes: ReadonlySet<string>;
  sourcesFailed: boolean;
}

const INITIAL: Loaded = {
  loading: true,
  error: '',
  saved: false,
  summary: null,
  manualTypes: new Set(),
  sourcesFailed: false,
};

/** The typed amounts and value choices of both countries, for one page. Provide it on the page component. */
@Injectable()
export class PortfolioStore {
  private readonly loaded = signal<Record<WatchlistMarket, Loaded>>({ US: INITIAL, India: INITIAL });
  private readonly entriesService = inject(PortfolioEntriesService);
  private readonly valueSourcesService = inject(PortfolioValueSourcesService);
  private readonly destroyRef = inject(DestroyRef);

  /** A failure leaves the other country and any values already shown as they are. */
  load(market: WatchlistMarket): void {
    this.update(market, { loading: true, error: '' });
    forkJoin({
      summary: this.entriesService.getSummary(currentUserId(), market),
      manual: this.valueSourcesService.getManualAssetTypes(currentUserId(), market).pipe(
        map((types) => ({ types, failed: false })),
        catchError(() => of({ types: [] as string[], failed: true })),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ summary, manual }) =>
          this.update(market, {
            loading: false,
            summary,
            manualTypes: new Set(manual.types),
            sourcesFailed: manual.failed,
          }),
        error: (error: unknown) =>
          this.update(market, {
            loading: false,
            error: apiErrorMessage(error, `The ${market} portfolio could not be loaded.`),
          }),
      });
  }

  setManual(market: WatchlistMarket, assetType: string, manual: boolean): void {
    this.update(market, { error: '' });
    this.valueSourcesService
      .setManual(currentUserId(), market, assetType, manual)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => this.update(market, { manualTypes: new Set(types), sourcesFailed: false }),
        error: (error: unknown) =>
          this.update(market, {
            error: apiErrorMessage(error, 'Your choice of amount could not be saved.'),
          }),
      });
  }

  /** `typed` are the asset types whose amounts the user just changed: those are now to be shown. */
  entriesSaved(market: WatchlistMarket, typed: readonly string[]): void {
    this.update(market, { saved: true });
    this.load(market);
    typed.forEach((assetType) => this.setManual(market, assetType, true));
  }

  /** `funds` only for the country they belong to. */
  view(market: WatchlistMarket, holdings: HoldingsState | undefined, funds?: HeldFunds): CountryPortfolio {
    const { loading, error, saved, summary, manualTypes, sourcesFailed } = this.loaded()[market];
    const base = { market, currency: currencyOf(market), error, saved };
    const pending =
      !!funds?.pending ||
      !holdings ||
      (holdings.loading && !holdings.rows.length) ||
      (!!holdings.pricing && holdings.rows.every((row) => row.price === null));
    if (!summary || pending) {
      return { ...base, loading: loading || (!!summary && pending), summary: null, sources: {}, notes: [] };
    }
    const valuation = applyHoldings(summary, holdings.rows, manualTypes, funds);
    const notes = notesFor(valuation.sources);
    if (holdings.failed) {
      notes.push('Your holdings could not be loaded, so Stocks and ETFs show your typed amounts.');
    }
    if (funds?.failed) {
      notes.push('Your mutual funds could not be loaded, so Mutual funds shows your typed amount.');
    }
    if (funds?.salesFailed && valuation.sources.MUTUAL_FUNDS) {
      notes.push('Your mutual fund sales could not be loaded, so units you sold may still count.');
    }
    if (sourcesFailed) {
      notes.push('Your choice of amounts could not be loaded, so holdings are used.');
    }
    return { ...base, loading, ...valuation, notes };
  }

  private update(market: WatchlistMarket, changes: Partial<Loaded>): void {
    this.loaded.update((all) => ({ ...all, [market]: { ...all[market], ...changes } }));
  }
}

function notesFor(sources: ValueSources): string[] {
  return (Object.keys(sources) as HeldAssetType[]).flatMap((type) => {
    const { holdings, leftOut } = sources[type]!;
    if (type === 'MUTUAL_FUNDS') {
      return !holdings
        ? ['Mutual funds: no units or NAV yet, so your funds are not used.']
        : leftOut
          ? [`Mutual funds: ${leftOut} without all units or a NAV, left out of the value as far as not known.`]
          : [];
    }
    if (!holdings) {
      return [`${HELD_NAMES[type]}: your holdings have no price or quantity yet, so they are not used.`];
    }
    return leftOut ? [`${HELD_NAMES[type]}: ${leftOut} without a price or quantity, left out of the holdings value.`] : [];
  });
}
