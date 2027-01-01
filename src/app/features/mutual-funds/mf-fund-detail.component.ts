import { CompareLinkComponent } from '../compare/compare-link.component';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { MfFundDetail } from '../../core/mutual-funds/mutual-fund.models';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { DonutChartComponent } from '../sectors/donut-chart.component';
import { FundResearchLinksComponent } from './fund-research-links.component';
import { crore, figure, percent, rupees, toSegments, trend } from './mf-view';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

type Loaded = { fund: MfFundDetail; error: '' } | { fund: null; error: string } | null;

const HOLDINGS_SHOWN = 15;

/** One fund's details from folio-market-feed-svc's catalog: costs, returns, risk, managers, plans and portfolio. */
@Component({
  selector: 'app-mf-fund-detail',
  standalone: true,
  imports: [CompareLinkComponent, AppDatePipe, DonutChartComponent, FundResearchLinksComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mf-fund-detail.component.html',
})
export class MfFundDetailComponent {
  readonly schemeCode = input.required<string>();
  readonly favorite = input(false);
  readonly favoriteToggled = output<MfFundDetail>();
  /** The person wants to record a purchase of the fund. */
  readonly bought = output<MfFundDetail>();
  /** Emits the loaded fund, so the page can name it. */
  readonly loadedFund = output<MfFundDetail>();

  readonly holdingsShown = HOLDINGS_SHOWN;
  readonly allHoldings = signal(false);
  readonly loaded = signal<Loaded>(null);
  private readonly fund = computed(() => this.loaded()?.fund ?? null);
  readonly assetSegments = computed(() => toSegments(this.fund()?.assetAllocation ?? []));
  readonly sectorSegments = computed(() => toSegments(this.fund()?.sectorAllocation ?? []));
  readonly shownHoldings = computed(() => {
    const holdings = this.fund()?.holdings ?? [];
    return this.allHoldings() ? holdings : holdings.slice(0, HOLDINGS_SHOWN);
  });
  readonly returnRows = computed(() => {
    const r = this.fund()?.returns;
    if (!r) {
      return [];
    }
    const rank = (value: number | null, count: number | null) => (value === null ? null : count ? `${value} of ${count}` : `${value}`);
    return [
      { label: '1 month', fund: r.return1m, category: null, rank: null },
      { label: '6 months', fund: r.return6m, category: null, rank: null },
      { label: '1 year', fund: r.return1y, category: r.categoryReturn1y, rank: rank(r.rank1y, r.rankCount1y) },
      { label: '3 years', fund: r.return3y, category: r.categoryReturn3y, rank: rank(r.rank3y, r.rankCount3y) },
      { label: '5 years', fund: r.return5y, category: r.categoryReturn5y, rank: rank(r.rank5y, r.rankCount5y) },
      { label: '10 years', fund: r.return10y, category: null, rank: null },
      { label: 'Since launch', fund: r.sinceLaunch, category: null, rank: null },
    ];
  });

  readonly crore = crore;
  readonly rupees = rupees;
  readonly percent = percent;
  readonly figure = figure;
  readonly trend = trend;

  private readonly service = inject(MutualFundService);

  constructor() {
    toObservable(this.schemeCode)
      .pipe(
        switchMap((code) =>
          this.service.getFund(code).pipe(
            map((fund): Loaded => ({ fund, error: '' })),
            catchError((failure: unknown) =>
              of<Loaded>({ fund: null, error: researchErrorMessage(failure, 'The fund could not be loaded.') }),
            ),
            startWith<Loaded>(null),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((loaded) => {
        this.allHoldings.set(false);
        this.loaded.set(loaded);
        if (loaded?.fund) {
          this.loadedFund.emit(loaded.fund);
        }
      });
  }

  /** Groww gives some websites without a scheme. */
  websiteOf(site: string): string {
    return /^https?:\/\//i.test(site) ? site : `https://${site}`;
  }
}
