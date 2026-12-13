import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { MfFundDetail } from '../../core/models/mutual-fund.models';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { MutualFundService } from '../../core/services/mutual-fund.service';
import { DonutChartComponent } from '../sectors/donut-chart.component';
import { crore, figure, percent, rupees, toSegments, trend } from './mf-view';

type Loaded = { fund: MfFundDetail; error: '' } | { fund: null; error: string } | null;

const HOLDINGS_SHOWN = 15;

/** One fund's details from folio-market-feed-svc's catalog: costs, returns, risk, managers, plans and portfolio. */
@Component({
  selector: 'app-mf-fund-detail',
  standalone: true,
  imports: [DatePipe, DonutChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!loaded()) { <p class="research-note" role="status">Loading the fund…</p> }
    @if (loaded()?.error; as error) { <p class="research-error" role="alert">{{ error }}</p> }
    @if (loaded()?.fund; as f) {
      <section class="card research-card mf-detail" aria-labelledby="mf-fund-title">
        <header class="detail-header">
          <div>
            <div class="title-line">
              <button type="button" class="favorite-star" [attr.aria-label]="'Favorite ' + f.name"
                [attr.aria-pressed]="favorite()" (click)="favoriteToggled.emit(f)">{{ favorite() ? '★' : '☆' }}</button>
              <h2 id="mf-fund-title">{{ f.name }}</h2>
            </div>
            <p class="updated">{{ f.amc.name }} · {{ f.category.group }} / {{ f.category.name }}
              @if (f.risk) { · {{ f.risk }} risk }@if (f.rating) { · Rated {{ f.rating }}/5 }</p>
          </div>
          <dl class="mf-headline">
            <div><dt>NAV</dt><dd>{{ rupees(f.nav) }}@if (f.navDate) { <small class="tile-note">{{ f.navDate | date:'d MMM y' }}</small> }</dd></div>
            <div><dt>Fund size</dt><dd>{{ crore(f.aumCrore) }}</dd></div>
            <div><dt>Expense ratio</dt><dd>{{ percent(f.expenseRatio) }}</dd></div>
          </dl>
        </header>
        @if (!f.detailSyncedAt) {
          <p class="research-note">Only the list figures are saved for this fund so far; its full details arrive with the
            next detail sync.</p>
        }
        @if (f.closed || !f.availableForInvestment) {
          <p class="research-note">This fund is not open for new investment through Groww.</p>
        }

        <div class="ipo-cards">
          <section class="card research-card">
            <h4>Returns</h4>
            <div class="table-wrap">
              <table>
                <thead><tr><th scope="col">Period</th><th scope="col" class="num">Fund</th><th scope="col" class="num">Category avg</th><th scope="col" class="num">Rank</th></tr></thead>
                <tbody>
                  @for (row of returnRows(); track row.label) {
                    <tr><th scope="row">{{ row.label }}</th>
                      <td class="num" [attr.data-trend]="trend(row.fund)">{{ percent(row.fund) }}</td>
                      <td class="num">{{ percent(row.category) }}</td>
                      <td class="num">{{ row.rank ?? '—' }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <p class="research-note">1 year and longer are annualised. Past returns do not promise future returns.</p>
          </section>
          <section class="card research-card">
            <h4>Risk</h4>
            <dl class="ipo-facts">
              <div><dt>Riskometer</dt><dd>{{ f.risk ?? '—' }}</dd></div>
              <div><dt>Standard deviation</dt><dd>{{ figure(f.returns.standardDeviation) }}</dd></div>
              <div><dt>Sharpe ratio</dt><dd>{{ figure(f.returns.sharpeRatio) }}</dd></div>
              <div><dt>Sortino ratio</dt><dd>{{ figure(f.returns.sortinoRatio) }}</dd></div>
              <div><dt>Alpha</dt><dd>{{ figure(f.returns.alpha) }}</dd></div>
              <div><dt>Beta</dt><dd>{{ figure(f.returns.beta) }}</dd></div>
            </dl>
          </section>
          <section class="card research-card">
            <h4>Costs and how to invest</h4>
            <dl class="ipo-facts">
              <div><dt>Expense ratio</dt><dd>{{ percent(f.expenseRatio) }}</dd></div>
              <div><dt>Exit load</dt><dd>{{ f.exitLoad ?? '—' }}</dd></div>
              <div><dt>Minimum SIP</dt><dd>{{ rupees(f.minSip) }}</dd></div>
              <div><dt>Minimum lumpsum</dt><dd>{{ rupees(f.minLumpsum) }}</dd></div>
              <div><dt>Lock-in</dt><dd>{{ f.lockIn ?? 'None' }}</dd></div>
              <div><dt>Portfolio turnover</dt><dd>{{ percent(f.portfolioTurnover) }}</dd></div>
            </dl>
          </section>
          <section class="card research-card">
            <h4>About the fund</h4>
            <dl class="ipo-facts">
              <div><dt>Benchmark</dt><dd>{{ f.benchmarkName ?? f.benchmark ?? '—' }}</dd></div>
              <div><dt>Launched</dt><dd>{{ f.launchDate ? (f.launchDate | date:'d MMM y') : '—' }}</dd></div>
              <div><dt>Plan</dt><dd>{{ f.planType ?? '—' }} {{ f.schemeType ?? '' }}</dd></div>
              <div><dt>ISIN</dt><dd>{{ f.isin ?? '—' }}</dd></div>
            </dl>
            @if (f.description) { <p>{{ f.description }}</p> }
            @if (f.category.taxImpact) { <p><strong>Tax:</strong> {{ f.category.taxImpact }}</p> }
          </section>
          <section class="card research-card">
            <h4>Fund managers</h4>
            <ul class="ipo-ai-list">
              @for (manager of f.managers; track manager.name) {
                <li><div class="head">{{ manager.name }}@if (manager.since) { <span class="tile-note">since {{ manager.since | date:'MMM y' }}</span> }</div>
                  @if (manager.education) { <div class="note">{{ manager.education }}</div> }
                  @if (manager.experience) { <div class="note">{{ manager.experience }}</div> }</li>
              } @empty { <li class="research-note">Not saved yet.</li> }
            </ul>
          </section>
          <section class="card research-card">
            <h4>Fund house</h4>
            <dl class="ipo-facts">
              <div><dt>Name</dt><dd>{{ f.amc.name }}</dd></div>
              <div><dt>Assets managed</dt><dd>{{ crore(f.amc.aumCrore) }}</dd></div>
              <div><dt>Rank by size</dt><dd>{{ f.amc.rank ?? '—' }}</dd></div>
              <div><dt>Funds here</dt><dd>{{ f.amc.fundCount }}</dd></div>
            </dl>
            @if (f.amc.website) { <p><a class="link-button" [href]="websiteOf(f.amc.website)" target="_blank" rel="noopener noreferrer">{{ f.amc.website }}</a></p> }
          </section>
        </div>

        @if (f.plans.length) {
          <section class="card research-card">
            <h4>Plans</h4>
            <div class="table-wrap">
              <table>
                <thead><tr><th scope="col">Plan</th><th scope="col">Scheme code</th><th scope="col" class="num">NAV</th><th scope="col" class="num">Expense</th><th scope="col" class="num">1Y</th><th scope="col" class="num">3Y</th><th scope="col" class="num">5Y</th></tr></thead>
                <tbody>
                  @for (plan of f.plans; track plan.schemeCode) {
                    <tr><th scope="row">{{ plan.planType ?? '—' }} {{ plan.schemeType ?? '' }}</th><td>{{ plan.schemeCode }}</td>
                      <td class="num">{{ rupees(plan.nav) }}</td><td class="num">{{ percent(plan.expenseRatio) }}</td>
                      <td class="num">{{ percent(plan.return1y) }}</td><td class="num">{{ percent(plan.return3y) }}</td>
                      <td class="num">{{ percent(plan.return5y) }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <p class="research-note">Regular plans pay a distributor commission, so their expense ratio is higher.</p>
          </section>
        }

        @if (f.holdings.length) {
          <div class="ipo-cards">
            <section class="card research-card" aria-label="Asset allocation">
              <h4>Asset allocation</h4>
              <app-donut-chart [segments]="assetSegments()" />
            </section>
            <section class="card research-card" aria-label="Sector allocation">
              <h4>Sector allocation</h4>
              <app-donut-chart [segments]="sectorSegments()" />
            </section>
          </div>
          <section class="card research-card">
            <h4>Holdings@if (f.portfolioDate) { <span class="tile-note"> as of {{ f.portfolioDate | date:'d MMM y' }}</span> }</h4>
            <div class="table-wrap">
              <table>
                <thead><tr><th scope="col">Holding</th><th scope="col">Sector</th><th scope="col">Type</th><th scope="col" class="num">Weight</th><th scope="col" class="num">Value</th></tr></thead>
                <tbody>
                  @for (holding of shownHoldings(); track $index) {
                    <tr><th scope="row">{{ holding.companyName }}</th><td>{{ holding.sectorName ?? '—' }}</td>
                      <td>{{ holding.instrumentName ?? holding.assetClass }}</td>
                      <td class="num">{{ percent(holding.weightPercent) }}</td><td class="num">{{ crore(holding.marketValueCrore) }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
            @if (f.holdings.length > holdingsShown) {
              <button type="button" class="research-button" [attr.aria-expanded]="allHoldings()"
                (click)="allHoldings.set(!allHoldings())">{{ allHoldings() ? 'Show fewer' : 'Show all ' + f.holdings.length + ' holdings' }}</button>
            }
            <p class="research-note">Allocation is added up from the holdings the fund reported.</p>
          </section>
        }
        <p class="research-note">Data as of {{ f.navDate ? (f.navDate | date:'d MMM y') : '—' }}@if (f.detailSyncedAt) {,
          saved {{ f.detailSyncedAt | date:'d MMM y, HH:mm' }} }. Source: Groww.</p>
      </section>
    }
  `,
})
export class MfFundDetailComponent {
  readonly schemeCode = input.required<string>();
  readonly favorite = input(false);
  readonly favoriteToggled = output<MfFundDetail>();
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
    toObservable(this.schemeCode).pipe(
      switchMap((code) => this.service.getFund(code).pipe(
        map((fund): Loaded => ({ fund, error: '' })),
        catchError((failure: unknown) => of<Loaded>({ fund: null, error: researchErrorMessage(failure, 'The fund could not be loaded.') })),
        startWith<Loaded>(null),
      )),
      takeUntilDestroyed(),
    ).subscribe((loaded) => {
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
