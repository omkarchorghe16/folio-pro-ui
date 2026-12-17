import {
  AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, output,
  signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../../core/market/us-symbols.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { saveStocksErrorMessage } from '../../../core/watchlists/save-stocks-error';
import { WatchlistAdditionsService } from '../../../core/watchlists/watchlist-additions.service';
import { ApiWatchlist, WatchlistsService } from '../../../core/watchlists/watchlists.service';
import { companyName } from '../stock-search/stock-matches';
import { watchlistSymbol } from './watchlist-symbol';

/** Picks one of the market's watchlists and saves the stock or ETF to it. */
@Component({
  selector: 'app-add-to-watchlist-dialog',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './add-to-watchlist-dialog.component.html',
  styleUrl: './add-to-watchlist-dialog.component.scss',
})
export class AddToWatchlistDialogComponent implements OnInit, AfterViewInit {
  readonly market = input.required<WatchlistMarket>();
  /** Already in the form watchlists store it. */
  readonly symbol = input.required<string>();
  readonly name = input<string | null | undefined>(null);
  readonly closed = output<void>();

  /** Null while loading. */
  readonly watchlists = signal<ApiWatchlist[] | null>(null);
  readonly loadFailed = signal(false);
  readonly selectedId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  /** The symbol list's name; null when it does not list the ticker, undefined while unknown. */
  private readonly listedName = signal<string | null | undefined>(undefined);

  readonly marketLabel = computed(() => this.market() === 'India' ? 'India' : 'US');
  readonly watchlistsPath = computed(() => this.market() === 'India' ? '/watchlists/india' : '/watchlists/us');
  readonly isNotListed = computed(() => this.listedName() === null);
  readonly displayName = computed(() => this.listedName() || this.name()?.trim() || this.symbol());

  private readonly watchlistsService = inject(WatchlistsService);
  private readonly additions = inject(WatchlistAdditionsService);
  private readonly usSymbols = inject(UsSymbolsService);
  private readonly nseSymbols = inject(NseSymbolsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngOnInit(): void {
    this.load();
    this.findListedName().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((name) => this.listedName.set(name));
  }

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
  }

  load(): void {
    this.loadFailed.set(false);
    this.watchlists.set(null);
    this.watchlistsService.getWatchlists(this.market()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lists) => {
        this.watchlists.set(lists);
        this.selectedId.set(lists.find((list) => !this.holds(list))?.id ?? null);
      },
      error: () => this.loadFailed.set(true),
    });
  }

  holds(list: ApiWatchlist): boolean {
    return list.items.some((item) => watchlistSymbol(this.market(), item.symbol) === this.symbol());
  }

  add(event: Event): void {
    event.preventDefault();
    const list = this.watchlists()?.find((candidate) => candidate.id === this.selectedId());
    if (!list || this.holds(list) || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.notice.set('');
    this.error.set('');
    // The name column holds 160 characters.
    const item = { symbol: this.symbol(), name: this.displayName().slice(0, 160) };
    // Not cancelled with the dialog, so that an open page still hears of a save that was under way.
    this.watchlistsService.addItems(this.market(), list.id, [item], environment.currentUserId).subscribe({
      next: ([saved]) => {
        this.saving.set(false);
        this.watchlists.update((lists) => lists!.map((other) =>
          other.id === list.id ? { ...other, items: [...other.items, saved] } : other));
        this.selectedId.set(null);
        this.notice.set(`${this.symbol()} added to ${list.name}.`);
        this.additions.announce({ market: this.market(), watchlistId: list.id, watchlistName: list.name, item: saved });
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(saveStocksErrorMessage(error));
      },
    });
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  /** The page or popup behind must not take the Escape or the click as its own. */
  keepInside(event: Event): void {
    event.stopPropagation();
  }

  /** Undefined when the list cannot be read, so that nothing is claimed about the ticker. */
  private findListedName(): Observable<string | null | undefined> {
    const matches$: Observable<{ symbol: string; name: string | null }[]> = this.market() === 'India'
      ? this.nseSymbols.search(this.symbol()) : this.usSymbols.search(this.symbol());
    return matches$.pipe(
      map((matches) => {
        const match = matches.find((found) => found.symbol.toUpperCase() === this.symbol());
        return match ? companyName(match.name) || this.symbol() : null;
      }),
      catchError(() => of(undefined)),
    );
  }
}
