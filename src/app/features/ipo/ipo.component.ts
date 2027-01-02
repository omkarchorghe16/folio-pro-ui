import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, switchMap } from 'rxjs';
import { IpoListing, IpoMarket } from '../../core/ipo/ipo.models';
import { IpoPreferencesService } from '../../core/ipo/ipo-preferences.service';
import { IpoService } from '../../core/ipo/ipo.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { FavoriteOrderedList } from '../../shared/state/favorite-ordered-list';
import { moveWithinGroup } from '../sectors/sector-order';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { MarketToggleComponent } from '../../shared/ui/market-toggle.component';
import { MenuHomeComponent } from '../../shared/ui/menu-home.component';
import { ShowTopOnChangeDirective } from '../../shared/directives/show-top-on-change.directive';
import { IpoDetailComponent } from './ipo-detail.component';
import { IpoLandingComponent } from './ipo-landing.component';
import { loadIpoLists } from './ipo-lists';
import { IPO_STATUS_TABS, filterIpos, formatDay, formatOfferSize, formatPriceRange, orderIpos, sortIpos } from './ipo-view';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { PreferencesService, marketOf } from '../../core/preferences/preferences.service';
import { lastMarket, rememberMarket } from '../../shared/state/market-memory';

type IssueFilter = 'all' | 'regular' | 'sme';

/** IPO page: US calendar (Finnhub) and India lists (Upstox) from folio-market-feed-svc. Styles: src/styles. */
@Component({
  selector: 'app-ipo',
  standalone: true,
  imports: [
    ChoiceToggleComponent,
    IpoDetailComponent,
    IpoLandingComponent,
    MarketToggleComponent,
    MenuHomeComponent,
    ShellComponent,
    ShowTopOnChangeDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ipo.component.html',
})
export class IpoComponent implements OnInit {
  private readonly features = inject(FeatureFlagsService);
  /** The markets the person's role may use on this page. */
  readonly markets = computed(() => (['US', 'India'] as const).filter((option) => this.features.allowsMarket('ipo', option)));
  readonly issueTypes: readonly { value: IssueFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'regular', label: 'Mainboard' },
    { value: 'sme', label: 'SME' },
  ];

  readonly market = signal<IpoMarket>(
    this.features.pickMarket('ipo', lastMarket<IpoMarket>('ipo', marketOf(inject(PreferencesService).preferences(), 'India'), 'India'), [
      'US',
      'India',
    ]),
  );
  readonly status = signal('expected');
  readonly filter = signal('');
  readonly issueFilter = signal<IssueFilter>('all');
  readonly selected = signal<IpoListing | null>(null);
  readonly isLoading = signal(true);
  readonly byStatus = signal<Record<string, IpoListing[]>>({});
  readonly failures = signal<string[]>([]);

  readonly tabs = computed(() => IPO_STATUS_TABS[this.market()]);
  readonly activeTab = computed(() => this.tabs().find((tab) => tab.status === this.status()) ?? this.tabs()[0]);
  /** The picked status's IPOs after the filters, in the order that suits the status. */
  private readonly matching = computed(() => {
    const rows = (this.byStatus()[this.status()] ?? []).filter(
      (ipo) => this.issueFilter() === 'all' || ipo.issueType === this.issueFilter(),
    );
    return sortIpos(filterIpos(rows, this.filter()), this.status());
  });
  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Every loaded IPO of the market: the order saved is of all of them, not only of the status shown. */
  private readonly allIpos = computed(() => Object.entries(this.byStatus()).flatMap(([status, rows]) => sortIpos(rows, status)));

  private readonly ipoService = inject(IpoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly load$ = new Subject<IpoMarket>();
  private readonly ipoPreferencesService = inject(IpoPreferencesService);

  /** Favorite IPOs and the user's order of them. */
  readonly list = new FavoriteOrderedList<string, IpoMarket, IpoListing>({
    market: () => this.market(),
    matching: () => this.matching(),
    all: () => this.allIpos(),
    arrange: orderIpos,
    moveWithinGroup,
    // A status that failed to load would lose its places.
    canReorder: () => !this.isFiltering() && !this.isLoading() && !this.failures().length,
    loadFavoriteIds: (market) => this.ipoPreferencesService.listFavoriteIds(market),
    saveFavorite: (market, id, isFavorite) => this.ipoPreferencesService.setFavorite(market, id, isFavorite),
    loadOrder: (market) => this.ipoPreferencesService.getOrder(market),
    saveOrder: (market, ids) => this.ipoPreferencesService.saveOrder(market, ids),
    starAttribute: 'data-ipo-id',
    orderLoadFailure: 'Your IPO order could not be loaded.',
    orderSaveFailure: 'The IPO order could not be saved.',
    resetAnnouncement: 'IPOs are listed by date again.',
  });

  ngOnInit(): void {
    this.load$
      .pipe(
        // A newer market replaces lists that are still loading.
        switchMap((market) => loadIpoLists(this.ipoService, market)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((loaded) => {
        this.byStatus.set(loaded.byStatus);
        this.failures.set(loaded.failures);
        this.isLoading.set(false);
        this.showFirstTabWithIpos();
      });
    this.load();
    this.list.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.failures.set([]);
    this.load$.next(this.market());
  }

  showMarket(market: IpoMarket): void {
    if (market === this.market()) {
      return;
    }
    this.list.leaveMarket();
    this.market.set(market);
    rememberMarket('ipo', market);
    this.status.set(IPO_STATUS_TABS[market][0].status);
    this.selected.set(null);
    this.filter.set('');
    this.issueFilter.set('all');
    this.byStatus.set({});
    this.load();
    this.list.load();
  }

  /** From a card of the default view: shows the IPO, and its status in the list beside it. */
  open(ipo: IpoListing): void {
    this.selected.set(ipo);
    this.status.set(ipo.status);
  }

  updateFilter(event: Event): void {
    this.filter.set((event.target as HTMLInputElement).value);
  }

  countOf(status: string): number {
    return this.byStatus()[status]?.length ?? 0;
  }

  /** The line under a name in the list: the timing, then the price range. */
  lineOf(ipo: IpoListing): string {
    const when = ipo.date ? formatDay(ipo.date) : 'No date';
    const price = formatPriceRange(ipo);
    const size = formatOfferSize(ipo.offerSize, ipo.currency);
    return [when, price !== '—' ? price : null, size !== '—' ? size : null].filter(Boolean).join(' · ');
  }

  /** Opens on the first status that has IPOs, so the page is not empty when the first tab is. */
  private showFirstTabWithIpos(): void {
    const tabs = this.tabs();
    if (!this.countOf(this.status())) {
      const first = tabs.find((tab) => this.countOf(tab.status));
      if (first) {
        this.status.set(first.status);
      }
    }
  }
}
