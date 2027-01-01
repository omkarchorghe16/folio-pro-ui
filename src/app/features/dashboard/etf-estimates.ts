import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
import { EtfSplitEstimate, EtfSplitService } from '../../core/etf/etf-split.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { EtfSplit } from './etf-split';

export interface NamedEtf {
  symbol: string;
  name: string;
}

type Rows = ReadonlyMap<string, EtfSplitEstimate>;

/** The saved AI estimates of what is inside the ETFs of one country, and the request for new ones. */
class MarketEstimates {
  readonly rows = signal<Rows>(new Map());
  readonly busy = signal(false);
  readonly message = signal('');
  readonly splits: Signal<ReadonlyMap<string, EtfSplit>> = computed(
    () =>
      new Map(
        [...this.rows()].map(([symbol, { sizes, sectors }]) => [
          symbol,
          {
            sizes: new Map(sizes.map(({ name, percent }) => [name, percent])),
            sectors: new Map(sectors.map(({ name, percent }) => [name, percent])),
          },
        ]),
      ),
  );

  add(found: readonly EtfSplitEstimate[]): void {
    this.rows.update((rows) => new Map([...rows, ...found.map((row): [string, EtfSplitEstimate] => [row.symbol, row])]));
  }
}

/** Estimates for the ETFs that no public report covers. Provide it on the page, beside HoldingFactsStore. */
@Injectable()
export class EtfEstimates {
  private readonly service = inject(EtfSplitService);
  private readonly markets: Record<WatchlistMarket, MarketEstimates> = { US: new MarketEstimates(), India: new MarketEstimates() };

  of(market: WatchlistMarket): Pick<MarketEstimates, 'rows' | 'busy' | 'message' | 'splits'> {
    return this.markets[market];
  }

  /** Reads what is saved. Without an answer the ETFs stay unknown, as without an estimate. */
  load(market: WatchlistMarket, symbols: readonly string[]): void {
    this.service
      .getSaved(market, symbols)
      .pipe(catchError(() => of([])))
      .subscribe((rows) => this.markets[market].add(rows));
  }

  /** Asks the AI, once for all of them. */
  estimate(market: WatchlistMarket, etfs: readonly NamedEtf[]): void {
    const state = this.markets[market];
    state.busy.set(true);
    state.message.set('');
    this.service.estimate(market, etfs).subscribe({
      next: (rows) => {
        state.busy.set(false);
        state.add(rows);
        const unknown = etfs.filter(({ symbol }) => !state.rows().has(symbol)).map(({ symbol }) => symbol);
        state.message.set(unknown.length ? `The AI does not know what these hold: ${unknown.join(', ')}.` : '');
      },
      error: (error: unknown) => {
        state.busy.set(false);
        state.message.set(apiErrorMessage(error, 'The AI could not be asked. Try again later.'));
      },
    });
  }
}
