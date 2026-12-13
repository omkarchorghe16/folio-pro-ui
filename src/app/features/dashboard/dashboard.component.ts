import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { environment } from '../../../environments/environment';
import {
  Currency,
  PortfolioAssetSummary,
  PortfolioEntriesSummary,
  currencyOf,
} from '../../core/portfolio/portfolio-entries.models';
import { MetricCardModel, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { PortfolioEntriesService } from '../../core/portfolio/portfolio-entries.service';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { MISSING, formatMoney, formatSignedMoney, formatSignedPercent } from './dashboard-format';
import { PortfolioEntryDialogComponent } from './portfolio-entry-dialog.component';
import { PortfolioViewDialogComponent } from './portfolio-view-dialog.component';

/** One country's portfolio as shown on the dashboard. */
interface CountryView {
  market: WatchlistMarket;
  currency: Currency;
  loading: boolean;
  error: string;
  /** Whether entries were saved in this visit, for the confirmation. */
  saved: boolean;
  summary: PortfolioEntriesSummary | null;
  metrics: MetricCardModel[];
}

interface EntryDialogTarget {
  market: WatchlistMarket;
  /** Asset type or sub asset type to focus. */
  code: string | null;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, ShellComponent, MetricCardComponent, PortfolioEntryDialogComponent, PortfolioViewDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  countries: CountryView[] = [this.emptyCountry('US'), this.emptyCountry('India')];
  entryDialog: EntryDialogTarget | null = null;
  /** Country shown in the breakdown popup. */
  viewedMarket: WatchlistMarket | null = null;

  readonly money = formatMoney;

  constructor(private readonly portfolioEntriesService: PortfolioEntriesService) {}

  ngOnInit(): void {
    this.countries.forEach((country) => this.loadCountry(country.market));
  }

  /** Loads one country; a failure leaves the other country and any values already shown as they are. */
  loadCountry(market: WatchlistMarket): void {
    this.updateCountry(market, { loading: true, error: '' });
    this.portfolioEntriesService.getSummary(environment.currentUserId, market).subscribe({
      next: (summary) => this.updateCountry(market, {
        loading: false, summary, metrics: this.toMetrics(summary),
      }),
      error: (error: unknown) => this.updateCountry(market, {
        loading: false, error: apiErrorMessage(error, `The ${market} portfolio could not be loaded.`),
      }),
    });
  }

  get viewedSummary(): PortfolioEntriesSummary | null {
    return this.countries.find((country) => country.market === this.viewedMarket)?.summary ?? null;
  }

  editFromView(market: WatchlistMarket, code: string): void {
    this.viewedMarket = null;
    this.openEntryDialog(market, code);
  }

  openEntryDialog(market: WatchlistMarket, code: string | null = null): void {
    this.entryDialog = { market, code };
  }

  onEntriesSaved(market: WatchlistMarket): void {
    this.entryDialog = null;
    this.updateCountry(market, { saved: true });
    this.loadCountry(market);
  }

  isEmpty(country: CountryView): boolean {
    return !!country.summary && !country.summary.totals;
  }

  emptyText(country: CountryView): string {
    return country.summary ? 'No entries yet.' : country.error ? 'Not available.' : 'Loading…';
  }

  allocation(asset: PortfolioAssetSummary): string {
    return asset.allocationPercent === null || asset.allocationPercent === undefined
      ? MISSING
      : `${asset.allocationPercent.toFixed(1)}%`;
  }

  trackMarket(_index: number, country: CountryView): string {
    return country.market;
  }

  trackAsset(_index: number, asset: PortfolioAssetSummary): string {
    return asset.assetType;
  }

  private emptyCountry(market: WatchlistMarket): CountryView {
    return { market, currency: currencyOf(market), loading: true, error: '', saved: false, summary: null, metrics: [] };
  }

  private updateCountry(market: WatchlistMarket, changes: Partial<CountryView>): void {
    this.countries = this.countries.map((country) => country.market === market ? { ...country, ...changes } : country);
  }

  private toMetrics(summary: PortfolioEntriesSummary): MetricCardModel[] {
    const { totals, currency } = summary;
    if (!totals) {
      return [];
    }
    const hasMonthlyReturn = totals.monthlyReturnPercent !== null && totals.monthlyReturnPercent !== undefined;
    const profitTone = this.tone(totals.profit);
    const returnTone = this.tone(totals.monthlyReturnPercent);
    const comparedToInvested = { up: 'more than invested', down: 'less than invested', neutral: 'same as invested' }[profitTone];
    return [
      { title: 'Net worth', value: formatMoney(totals.currentValue, currency), change: currency, tone: 'neutral', valueTone: profitTone, detail: comparedToInvested },
      { title: 'Total invested', value: formatMoney(totals.investedAmount, currency), change: currency, tone: 'neutral', valueTone: 'neutral', detail: 'cost of what you hold' },
      { title: 'Total profit', value: formatSignedMoney(totals.profit, currency), change: formatSignedPercent(totals.profitPercent), tone: profitTone, valueTone: profitTone, detail: 'value minus invested' },
      { title: 'Monthly return', value: formatSignedPercent(totals.monthlyReturnPercent), change: currency, tone: 'neutral', valueTone: returnTone, detail: hasMonthlyReturn ? 'without new money' : 'needs the previous month' },
    ];
  }

  private tone(value: number | null | undefined): MetricCardModel['tone'] {
    return !value ? 'neutral' : value > 0 ? 'up' : 'down';
  }
}
