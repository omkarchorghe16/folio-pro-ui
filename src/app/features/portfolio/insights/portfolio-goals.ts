import { Injectable } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { browserStore } from '../../../shared/state/browser-store';

export type TargetSize = 'LARGE' | 'MID' | 'SMALL';

/** Percent of the country's stocks and ETFs. */
export interface Goals {
  targets: Partial<Record<TargetSize, number>>;
  maxHolding: number;
  maxSector: number;
}

const DEFAULTS: Goals = { targets: {}, maxHolding: 10, maxSector: 25 };

/** Null when the text is not a number from 0 to 100. */
export function typedPercent(text: string): number | null {
  const value = Number(text);
  return text.trim() !== '' && value >= 0 && value <= 100 ? value : null;
}

/** What the person aims for in each country. */
@Injectable()
export class PortfolioGoals {
  private readonly store = browserStore<Partial<Record<WatchlistMarket, Goals>>>('portfolio-goals', {});

  of(market: WatchlistMarket): Goals {
    return { ...DEFAULTS, ...this.store.value()[market] };
  }

  change(market: WatchlistMarket, changes: Partial<Goals>): void {
    this.store.update((goals) => ({ ...goals, [market]: { ...this.of(market), ...changes } }));
  }
}
