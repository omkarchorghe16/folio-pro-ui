import { Injectable, signal } from '@angular/core';
import { currentUserId } from '../../core/auth/current-user';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { SizeGroup } from './size-allocation-calculations';

type Picks = Partial<Record<WatchlistMarket, Record<string, SizeGroup>>>;

/** The sizes a person gave to holdings the app cannot size, such as theme ETFs. Kept in this browser, per account. */
@Injectable()
export class SizePicks {
  private readonly key = `folio.size-picks.${currentUserId()}`;
  private readonly picks = signal<Picks>(this.read());

  of(market: WatchlistMarket): Record<string, SizeGroup> {
    return this.picks()[market] ?? {};
  }

  pick(market: WatchlistMarket, symbol: string, size: SizeGroup | null): void {
    this.picks.update((picks) => {
      const { [symbol]: _before, ...others } = picks[market] ?? {};
      return { ...picks, [market]: size ? { ...others, [symbol]: size } : others };
    });
    globalThis.localStorage?.setItem(this.key, JSON.stringify(this.picks()));
  }

  private read(): Picks {
    try {
      return (JSON.parse(globalThis.localStorage?.getItem(this.key) ?? '{}') as Picks | null) ?? {};
    } catch {
      return {};
    }
  }
}
