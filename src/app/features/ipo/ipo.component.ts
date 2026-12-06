import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { IpoListing, IpoMarket } from '../../core/models/ipo.models';
import { IpoService } from '../../core/services/ipo.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { IpoDetailComponent } from './ipo-detail.component';
import {
  IPO_STATUS_TABS, filterIpos, formatDay, formatOfferSize, formatPriceRange, ipoErrorMessage, sortIpos,
} from './ipo-view';

type IssueFilter = 'all' | 'regular' | 'sme';

/** The IPOs of one market by status, as the Sectors page lists sectors: the list on the left, the picked IPO beside it. */
interface Loaded {
  byStatus: Record<string, IpoListing[]>;
  /** Statuses whose list could not be loaded, with the reason. */
  failures: string[];
}

/** IPO page: US calendar (Finnhub) and India lists (Upstox) from folio-market-feed-svc. Styles: styles.scss. */
@Component({
  selector: 'app-ipo',
  standalone: true,
  imports: [ShellComponent, IpoDetailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell sectors-page ipo-page">
        <div class="page-header">
          <div><h1>IPO Screen</h1><p>Upcoming, open and recently listed IPOs in the US and India.</p></div>
          <div role="group" aria-label="Market">
            @for (option of markets; track option.value) {
              <button type="button" class="research-button" [attr.aria-pressed]="option.value === market()"
                (click)="showMarket(option.value)">{{ option.label }}</button>
            }
          </div>
        </div>
        <div class="sectors-layout">
          <nav class="card sector-list" aria-label="IPOs">
            <div role="tablist" class="ipo-tabs" [attr.aria-label]="market() + ' IPO status'">
              @for (tab of tabs(); track tab.status) {
                <button type="button" role="tab" class="ipo-tab" [attr.aria-selected]="tab.status === status()"
                  (click)="status.set(tab.status)">{{ tab.label }}
                  <span class="ipo-count">{{ countOf(tab.status) }}</span></button>
              }
            </div>
            <p class="research-note">{{ activeTab().hint }}</p>
            <input type="search" aria-label="Filter IPOs" placeholder="Filter by name, symbol or industry"
              [value]="filter()" (input)="updateFilter($event)">
            @if (market() === 'India') {
              <div role="group" aria-label="Issue type" class="ipo-issue-types">
                @for (option of issueTypes; track option.value) {
                  <button type="button" class="research-button" [attr.aria-pressed]="issueFilter() === option.value"
                    (click)="issueFilter.set(option.value)">{{ option.label }}</button>
                }
              </div>
            }
            <div role="status">
              @if (isLoading()) { <p class="research-note">Loading IPOs…</p> }
              @else if (!failures().length && !shown().length) { <p class="research-note">No IPO here.</p> }
            </div>
            @if (failures().length) {
              <p class="research-error" role="alert">{{ failures()[0] }}
                <button type="button" class="research-button" (click)="load()">Try again</button></p>
            }
            <ul>
              @for (ipo of shown(); track ipo.id) {
                <li>
                  <button type="button" class="sector-pick ipo-pick" (click)="selected.set(ipo)"
                    [attr.aria-current]="ipo.id === selected()?.id ? 'true' : null">
                    <span class="sector-name">{{ ipo.name }}</span>
                    <span class="ipo-line">{{ lineOf(ipo) }}</span>
                  </button>
                </li>
              }
            </ul>
          </nav>
          <div class="sector-detail">
            @if (selected(); as ipo) {
              <app-ipo-detail [listing]="ipo" />
            } @else {
              <div class="card research-card">
                <p class="research-note">Pick an IPO to see its price range, size, timeline and links to its documents.
                  {{ market() === 'US'
                    ? 'The US calendar comes from Finnhub.' : 'The India lists come from Upstox.' }}</p>
              </div>
            }
          </div>
        </div>
      </div>
    </app-shell>
  `,
})
export class IpoComponent implements OnInit {
  readonly markets: readonly { value: IpoMarket; label: string }[] = [
    { value: 'US', label: 'US' }, { value: 'India', label: 'India' },
  ];
  readonly issueTypes: readonly { value: IssueFilter; label: string }[] = [
    { value: 'all', label: 'All' }, { value: 'regular', label: 'Mainboard' }, { value: 'sme', label: 'SME' },
  ];

  readonly market = signal<IpoMarket>('US');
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
  readonly shown = computed(() => {
    const rows = (this.byStatus()[this.status()] ?? [])
      .filter((ipo) => this.issueFilter() === 'all' || ipo.issueType === this.issueFilter());
    return sortIpos(filterIpos(rows, this.filter()), this.status());
  });

  private readonly ipoService = inject(IpoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly load$ = new Subject<IpoMarket>();

  ngOnInit(): void {
    this.load$.pipe(
      // A newer market replaces lists that are still loading.
      switchMap((market) => this.fetch(market)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((loaded) => {
      this.byStatus.set(loaded.byStatus);
      this.failures.set(loaded.failures);
      this.isLoading.set(false);
      this.showFirstTabWithIpos();
    });
    this.load();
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
    this.market.set(market);
    this.status.set(IPO_STATUS_TABS[market][0].status);
    this.selected.set(null);
    this.filter.set('');
    this.issueFilter.set('all');
    this.byStatus.set({});
    this.load();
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

  private fetch(market: IpoMarket) {
    if (market === 'US') {
      return this.ipoService.listUsIpos().pipe(
        map((rows): Loaded => ({
          byStatus: Object.fromEntries(IPO_STATUS_TABS.US.map((tab) =>
            [tab.status, rows.filter((ipo) => ipo.status === tab.status)])),
          failures: [],
        })),
        catchError((error: unknown) => of<Loaded>({
          byStatus: {}, failures: [ipoErrorMessage(error, 'The US IPOs could not be loaded.')],
        })),
      );
    }
    const requests = IPO_STATUS_TABS.India.map((tab) => this.ipoService.listIndiaIpos(tab.status).pipe(
      map((rows) => ({ status: tab.status, rows, failure: '' })),
      catchError((error: unknown) => of({
        status: tab.status, rows: [] as IpoListing[],
        failure: ipoErrorMessage(error, `The ${tab.label.toLowerCase()} IPOs could not be loaded.`),
      })),
    ));
    return forkJoin(requests).pipe(map((results): Loaded => ({
      byStatus: Object.fromEntries(results.map((result) => [result.status, result.rows])),
      failures: results.map((result) => result.failure).filter(Boolean),
    })));
  }
}
