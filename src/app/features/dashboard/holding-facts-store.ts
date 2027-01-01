import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, map, of, scan, startWith, switchMap } from 'rxjs';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { EtfHoldings, EtfHoldingsService } from '../../core/market/etf-holdings.service';
import { HoldingFacts, HoldingFactsService } from '../../core/portfolio/holding-facts.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { notCompaniesName } from './etf-category';
import { EtfEstimates, NamedEtf } from './etf-estimates';
import { EtfSplit, splitEtfs } from './etf-split';
import { HoldingsState } from './sector-allocation-calculations';

export type FactsBySymbol = ReadonlyMap<string, HoldingFacts>;
export type TypesBySymbol = ReadonlyMap<string, readonly string[]>;

interface MarketFacts {
  facts: Signal<FactsBySymbol>;
  /** The types of each ETF on the ETFs page. */
  etfTypes: Signal<TypesBySymbol>;
  /** What is inside each ETF: from its public report (US), or else estimated by AI. */
  etfSplits: Signal<ReadonlyMap<string, EtfSplit>>;
  /** ETFs that hold companies which no public report lists, so that only an estimate can tell. */
  unreportedEtfs: Signal<readonly NamedEtf[]>;
}

/** What the US ETFs hold, and how far reading it is. */
export interface EtfContents {
  isLoading: boolean;
  isFailed: boolean;
  /** The sector or size of some companies is still being looked up. */
  isLookingUp: boolean;
  etfs: readonly EtfHoldings[];
}

const NO_FACTS: FactsBySymbol = new Map();
const NO_TYPES: TypesBySymbol = new Map();
const NO_CONTENTS: EtfContents = { isLoading: false, isFailed: false, isLookingUp: false, etfs: [] };

/** Facts about the holdings of both countries, asked for once per page. Provide it on the page, which sets `states`. */
@Injectable()
export class HoldingFactsStore {
  readonly states = signal<Partial<Record<WatchlistMarket, HoldingsState>>>({});

  private readonly holdingFactsService = inject(HoldingFactsService);
  private readonly etfCatalogService = inject(EtfCatalogService);
  private readonly etfHoldingsService = inject(EtfHoldingsService);
  private readonly estimates = inject(EtfEstimates);
  /** One text, so that new prices of the same ETFs do not ask again. */
  private readonly usEtfs = computed(() =>
    (this.states().US?.rows ?? [])
      .filter(({ holding }) => holding.assetType === 'ETF')
      .map(({ holding }) => holding.symbol)
      .sort()
      .join(' '),
  );
  readonly usEtfContents = toSignal(
    toObservable(this.usEtfs).pipe(
      switchMap((symbols) =>
        this.etfHoldingsService.watch(symbols ? symbols.split(' ') : []).pipe(
          map(({ rows, refreshing }): EtfContents => ({ ...NO_CONTENTS, isLookingUp: refreshing.length > 0, etfs: rows })),
          catchError(() => of<EtfContents>({ ...NO_CONTENTS, isFailed: true })),
          startWith<EtfContents>({ ...NO_CONTENTS, isLoading: !!symbols }),
        ),
      ),
    ),
    { initialValue: NO_CONTENTS },
  );
  private readonly markets: Record<WatchlistMarket, MarketFacts> = { US: this.follow('US'), India: this.follow('India') };

  of(market: WatchlistMarket): MarketFacts {
    return this.markets[market];
  }

  private follow(market: WatchlistMarket): MarketFacts {
    const rows = computed(() => this.states()[market]?.rows ?? []);
    // One text, so that new prices of the same holdings do not ask again.
    const symbols = computed(() =>
      rows()
        .map(({ holding }) => holding.symbol)
        .sort()
        .join(' '),
    );
    const hasEtfs = computed(() => rows().some(({ holding }) => holding.assetType === 'ETF'));
    const facts$ = toObservable(symbols).pipe(
      distinctUntilChanged(),
      switchMap((text) =>
        this.holdingFactsService.watch(market, text ? text.split(' ') : []).pipe(
          scan((known, latest) => new Map([...known, ...latest]), NO_FACTS),
          catchError(() => of(NO_FACTS)),
        ),
      ),
    );
    const types$ = toObservable(hasEtfs).pipe(switchMap((isNeeded) => (isNeeded ? this.loadTypes(market) : of(NO_TYPES))));
    const etfTypes = toSignal(types$, { initialValue: NO_TYPES });
    const reported = computed(() => splitEtfs(market === 'US' ? this.usEtfContents().etfs : []));
    const unreportedEtfs = computed(() => {
      const { isLoading, etfs } = this.usEtfContents();
      const isRead = (symbol: string): boolean =>
        market === 'India' || (!isLoading && !etfs.some((etf) => etf.symbol === symbol && etf.status === 'LOADING'));
      return rows()
        .map(({ holding }) => holding)
        .filter(({ assetType, symbol }) => assetType === 'ETF' && !reported().has(symbol) && isRead(symbol))
        .filter((holding) => !notCompaniesName(holding, etfTypes().get(holding.symbol) ?? []))
        .map(({ symbol, name }) => ({ symbol, name }));
    });
    toObservable(
      computed(() =>
        unreportedEtfs()
          .map(({ symbol }) => symbol)
          .sort()
          .join(' '),
      ),
    )
      .pipe(takeUntilDestroyed())
      .subscribe((text) => this.estimates.load(market, text ? text.split(' ') : []));
    return {
      facts: toSignal(facts$, { initialValue: NO_FACTS }),
      etfTypes,
      etfSplits: computed(() => new Map([...this.estimates.of(market).splits(), ...reported()])),
      unreportedEtfs,
    };
  }

  private loadTypes(market: WatchlistMarket) {
    return this.etfCatalogService.getCatalog(market).pipe(
      map(({ categories, etfs }): TypesBySymbol => {
        const types = categories.filter(({ kind }) => kind === 'TYPE');
        return new Map(etfs.map(({ id, symbol }) => [symbol, types.filter(({ etfIds }) => etfIds.includes(id)).map(({ name }) => name)]));
      }),
      catchError(() => of(NO_TYPES)),
    );
  }
}
