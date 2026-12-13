import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, viewChildren } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Currency, PortfolioEntriesSummary, currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { PortfolioEntriesService } from '../../core/portfolio/portfolio-entries.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AssetBreakdownTableComponent } from '../dashboard/asset-breakdown-table.component';
import { PortfolioEntryDialogComponent } from '../dashboard/portfolio-entry-dialog.component';
import { HoldingsState } from '../dashboard/sector-allocation-calculations';
import { SectorAllocationComponent } from '../dashboard/sector-allocation.component';
import { StockHoldingsPanelComponent } from '../dashboard/stock-holdings-panel.component';

/** One country's monthly entries, for the All portfolios table. */
interface CountryView {
  market: WatchlistMarket;
  currency: Currency;
  loading: boolean;
  error: string;
  /** Whether entries were saved in this visit, for the confirmation. */
  saved: boolean;
  summary: PortfolioEntriesSummary | null;
}

interface EntryDialogTarget {
  market: WatchlistMarket;
  /** Asset type or sub asset type to focus. */
  code: string | null;
}

/** The All portfolios tables and the US and India stocks & ETFs, moved here from the dashboard. */
@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [
    CommonModule, ShellComponent, AssetBreakdownTableComponent, PortfolioEntryDialogComponent,
    SectorAllocationComponent, StockHoldingsPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './portfolio.component.html',
  styleUrl: './portfolio.component.scss',
})
export class PortfolioComponent implements OnInit {
  countries: CountryView[] = [this.emptyCountry('US'), this.emptyCountry('India')];
  entryDialog: EntryDialogTarget | null = null;
  /** What the stocks & ETFs tables show, for the sector allocation. */
  readonly holdings = computed(() => {
    const states: Partial<Record<WatchlistMarket, HoldingsState>> = {};
    for (const panel of this.holdingPanels()) {
      states[panel.market()] = panel.state();
    }
    return states;
  });
  private readonly holdingPanels = viewChildren(StockHoldingsPanelComponent);

  constructor(private readonly portfolioEntriesService: PortfolioEntriesService) {}

  ngOnInit(): void {
    this.countries.forEach((country) => this.loadCountry(country.market));
  }

  /** Loads one country; a failure leaves the other country and any values already shown as they are. */
  loadCountry(market: WatchlistMarket): void {
    this.updateCountry(market, { loading: true, error: '' });
    this.portfolioEntriesService.getSummary(environment.currentUserId, market).subscribe({
      next: (summary) => this.updateCountry(market, { loading: false, summary }),
      error: (error: unknown) => this.updateCountry(market, {
        loading: false, error: apiErrorMessage(error, `The ${market} portfolio could not be loaded.`),
      }),
    });
  }

  openEntryDialog(market: WatchlistMarket, code: string | null = null): void {
    this.entryDialog = { market, code };
  }

  onEntriesSaved(market: WatchlistMarket): void {
    this.entryDialog = null;
    this.updateCountry(market, { saved: true });
    this.loadCountry(market);
  }

  emptyText(country: CountryView): string {
    return country.summary ? 'No entries yet.' : country.error ? 'Not available.' : 'Loading…';
  }

  trackMarket(_index: number, country: CountryView): string {
    return country.market;
  }

  private emptyCountry(market: WatchlistMarket): CountryView {
    return { market, currency: currencyOf(market), loading: true, error: '', saved: false, summary: null };
  }

  private updateCountry(market: WatchlistMarket, changes: Partial<CountryView>): void {
    this.countries = this.countries.map((country) => country.market === market ? { ...country, ...changes } : country);
  }
}
