import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { WatchlistMarket } from '../portfolio/wealth.models';
import { ApiWatchlistItem } from './watchlists.service';

export interface WatchlistAddition {
  market: WatchlistMarket;
  watchlistId: number;
  watchlistName: string;
  item: ApiWatchlistItem;
}

/** Tells an open page that a stock was saved to a watchlist from outside its own list, so that it can show it. */
@Injectable({ providedIn: 'root' })
export class WatchlistAdditionsService {
  private readonly subject = new Subject<WatchlistAddition>();
  readonly added$ = this.subject.asObservable();

  announce(addition: WatchlistAddition): void {
    this.subject.next(addition);
  }
}
