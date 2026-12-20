import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Observable, Subject, catchError, debounceTime, forkJoin, map, of, switchMap } from 'rxjs';
import { NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../../core/market/us-symbols.service';
import { StockMatch, companyName, rankMatches } from './stock-matches';

const RESULTS_PER_MARKET = 8;
const DEBOUNCE_MILLISECONDS = 200;

interface Found {
  matches: StockMatch[];
  /** A market whose list could not be searched. */
  failed: string[];
}

/** The top bar's search over the US and NSE symbol lists; picking a stock opens its analysis page. */
@Component({
  selector: 'app-stock-search',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stock-search.component.html',
  styleUrl: './stock-search.component.scss',
})
export class StockSearchComponent {
  private readonly router = inject(Router);
  private readonly usSymbols = inject(UsSymbolsService);
  private readonly nseSymbols = inject(NseSymbolsService);
  private readonly queries$ = new Subject<string>();

  readonly query = signal('');
  readonly found = signal<Found | null>(null);
  readonly active = signal(0);
  readonly open = signal(false);

  constructor() {
    this.queries$
      .pipe(
        debounceTime(DEBOUNCE_MILLISECONDS),
        switchMap((query) => (query.trim() ? this.search(query) : of(null))),
        takeUntilDestroyed(),
      )
      .subscribe((found) => {
        this.found.set(found);
        this.active.set(0);
      });
  }

  type(query: string): void {
    this.query.set(query);
    this.open.set(true);
    // Matches of the earlier text must not be picked with Enter.
    this.found.set(null);
    this.queries$.next(query);
  }

  keydown(event: KeyboardEvent): void {
    const matches = this.found()?.matches ?? [];
    if (event.key === 'Escape') {
      this.open.set(false);
    } else if (matches.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.open.set(true);
      this.active.update((index) => (index + step + matches.length) % matches.length);
    } else if (event.key === 'Enter' && this.open() && matches.length) {
      event.preventDefault();
      this.choose(matches[this.active()]);
    }
  }

  choose(match: StockMatch): void {
    this.open.set(false);
    this.query.set('');
    this.found.set(null);
    this.queries$.next('');
    void this.router.navigate(['/stock', match.market, match.symbol]);
  }

  private search(query: string): Observable<Found> {
    const failed: string[] = [];
    const safely = (market: string, matches$: Observable<StockMatch[]>) =>
      matches$.pipe(
        catchError(() => {
          failed.push(market);
          return of<StockMatch[]>([]);
        }),
      );
    return forkJoin([
      safely(
        'US',
        this.usSymbols
          .search(query, RESULTS_PER_MARKET, 'EQUITY')
          .pipe(map((symbols) => symbols.map((item): StockMatch => ({ market: 'us', symbol: item.symbol, name: companyName(item.name) })))),
      ),
      safely(
        'India',
        this.nseSymbols
          .search(query, RESULTS_PER_MARKET, 'EQUITY')
          .pipe(
            map((symbols) => symbols.map((item): StockMatch => ({ market: 'india', symbol: item.symbol, name: companyName(item.name) }))),
          ),
      ),
    ]).pipe(map(([us, india]) => ({ matches: rankMatches(query, [...us, ...india]), failed })));
  }
}
