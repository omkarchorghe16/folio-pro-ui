import { Injectable } from '@angular/core';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { browserStore } from '../../shared/state/browser-store';
import { SizeGroup } from './size-allocation-calculations';

type Picks = Partial<Record<WatchlistMarket, Record<string, SizeGroup>>>;

/** The sizes a person gave to holdings the app cannot size, such as theme ETFs. */
@Injectable()
export class SizePicks {
  private readonly store = browserStore<Picks>('size-picks', {});

  of(market: WatchlistMarket): Record<string, SizeGroup> {
    return this.store.value()[market] ?? {};
  }

  pick(market: WatchlistMarket, symbol: string, size: SizeGroup | null): void {
    this.store.update((picks) => {
      const { [symbol]: _before, ...others } = picks[market] ?? {};
      return { ...picks, [market]: size ? { ...others, [symbol]: size } : others };
    });
  }
}
