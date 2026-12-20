import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  effect,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { NseSymbolsService } from '../../../core/market/nse-symbols.service';
import { UsSymbolsService } from '../../../core/market/us-symbols.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { saveStocksErrorMessage } from '../../../core/watchlists/save-stocks-error';
import { WatchlistAdditionsService } from '../../../core/watchlists/watchlist-additions.service';
import { ApiWatchlist, WatchlistsService } from '../../../core/watchlists/watchlists.service';
import { companyName } from '../stock-search/stock-matches';
import { watchlistSymbol } from './watchlist-symbol';
import { currentUserId } from '../../../core/auth/current-user';

/** Filters and ticks any of the market's watchlists and saves the stock or ETF to all of them. */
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
  /** Ids ticked by the person; they stay ticked while the filter hides them. */
  readonly selectedIds = signal<number[]>([]);
  /** What was typed in the filter box. */
  readonly filter = signal('');
  readonly saving = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  /** The symbol list's name; null when it does not list the ticker, undefined while unknown. */
  private readonly listedName = signal<string | null | undefined>(undefined);

  readonly marketLabel = computed(() => (this.market() === 'India' ? 'India' : 'US'));
  readonly watchlistsPath = computed(() => (this.market() === 'India' ? '/watchlists/india' : '/watchlists/us'));
  readonly isNotListed = computed(() => this.listedName() === null);
  /** The lists whose name contains the typed text (case ignored). */
  readonly visibleLists = computed(() => {
    const text = this.filter().trim().toLowerCase();
    return (this.watchlists() ?? []).filter((list) => !text || list.name.toLowerCase().includes(text));
  });
  readonly displayName = computed(() => this.listedName() || this.name()?.trim() || this.symbol());

  private readonly watchlistsService = inject(WatchlistsService);
  private readonly additions = inject(WatchlistAdditionsService);
  private readonly usSymbols = inject(UsSymbolsService);
  private readonly nseSymbols = inject(NseSymbolsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly filterBox = viewChild<ElementRef<HTMLInputElement>>('filterBox');

  constructor() {
    // The box appears once the lists have loaded; the person can type at once.
    effect(() => this.filterBox()?.nativeElement.focus());
  }

  ngOnInit(): void {
    this.load();
    this.findListedName()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((name) => this.listedName.set(name));
  }

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
  }

  load(): void {
    this.loadFailed.set(false);
    this.watchlists.set(null);
    this.watchlistsService
      .getWatchlists(this.market())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lists) => {
          this.watchlists.set(lists);
          this.selectedIds.set([]);
        },
        error: () => this.loadFailed.set(true),
      });
  }

  holds(list: ApiWatchlist): boolean {
    return list.items.some((item) => watchlistSymbol(this.market(), item.symbol) === this.symbol());
  }

  isSelected(list: ApiWatchlist): boolean {
    return this.selectedIds().includes(list.id);
  }

  toggle(list: ApiWatchlist): void {
    if (this.holds(list) || this.saving()) {
      return;
    }
    this.error.set('');
    this.selectedIds.update((ids) => (ids.includes(list.id) ? ids.filter((id) => id !== list.id) : [...ids, list.id]));
  }

  setFilter(event: Event): void {
    this.filter.set((event.target as HTMLInputElement).value);
  }

  /** Saves the stock to every ticked list, each with the same call as the watchlist page. */
  add(event: Event): void {
    event.preventDefault();
    const targets = (this.watchlists() ?? []).filter((list) => this.selectedIds().includes(list.id) && !this.holds(list));
    if (this.saving()) {
      return;
    }
    if (!targets.length) {
      this.notice.set('');
      this.error.set('Tick at least one watchlist.');
      return;
    }
    this.saving.set(true);
    this.notice.set('');
    this.error.set('');
    // The name column holds 160 characters.
    const item = { symbol: this.symbol(), name: this.displayName().slice(0, 160) };
    const done: string[] = [];
    const failed: string[] = [];
    let problem = '';
    const finish = () => {
      if (done.length + failed.length < targets.length) {
        return;
      }
      this.saving.set(false);
      this.notice.set(done.length ? `${this.symbol()} added to ${done.join(', ')}.` : '');
      this.error.set(failed.length ? `${this.symbol()} was not added to ${failed.join(', ')}. ${problem}`.trim() : '');
      if (!failed.length) {
        // Everything was saved: the popup has done its job, and the page behind shows the addition.
        this.close();
      }
    };
    for (const list of targets) {
      // Not cancelled with the dialog, so that an open page still hears of a save that was under way.
      this.watchlistsService.addItems(this.market(), list.id, [item], currentUserId()).subscribe({
        next: ([saved]) => {
          this.watchlists.update((lists) =>
            lists!.map((other) => (other.id === list.id ? { ...other, items: [...other.items, saved] } : other)),
          );
          this.selectedIds.update((ids) => ids.filter((id) => id !== list.id));
          this.additions.announce({ market: this.market(), watchlistId: list.id, watchlistName: list.name, item: saved });
          done.push(list.name);
          finish();
        },
        error: (error: unknown) => {
          problem = saveStocksErrorMessage(error);
          failed.push(list.name);
          finish();
        },
      });
    }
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
    const matches$: Observable<{ symbol: string; name: string | null }[]> =
      this.market() === 'India' ? this.nseSymbols.search(this.symbol()) : this.usSymbols.search(this.symbol());
    return matches$.pipe(
      map((matches) => {
        const match = matches.find((found) => found.symbol.toUpperCase() === this.symbol());
        return match ? companyName(match.name) || this.symbol() : null;
      }),
      catchError(() => of(undefined)),
    );
  }
}
