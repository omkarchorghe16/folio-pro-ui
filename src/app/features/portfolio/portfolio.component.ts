import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, viewChildren } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Currency, PortfolioEntriesSummary, currencyOf } from '../../core/models/portfolio-entries.models';
import { WatchlistMarket } from '../../core/models/wealth.models';
import { apiErrorMessage } from '../../core/services/api-error';
import { PortfolioEntriesService } from '../../core/services/portfolio-entries.service';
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
  template: `
    <app-shell [wideRail]="true">
      <div class="page-shell">
        <div class="page-header">
          <div>
            <h1>Portfolio</h1>
            <p>Your US and India asset types and stock holdings, each in its own currency.</p>
          </div>
          <span class="data-note">Portfolio values as you entered them · stock prices from market data</span>
        </div>

        <section class="card panel-block portfolios-panel" aria-labelledby="portfolios-heading">
          <div class="panel-header">
            <span class="eyebrow">Asset types and sub asset types</span>
            <h2 id="portfolios-heading">All portfolios</h2>
          </div>
          <div class="portfolio-table" *ngFor="let country of countries; trackBy: trackMarket">
            <h3>{{ country.market }} portfolio <span class="eyebrow">{{ country.currency }}</span></h3>
            <p class="state-note text-success" role="status" *ngIf="country.saved">Saved {{ country.market }} changes.</p>
            <p class="dialog-error" role="alert" *ngIf="country.error">
              {{ country.error }}
              <button type="button" class="secondary-button" (click)="loadCountry(country.market)">Try again</button>
            </p>
            <app-asset-breakdown-table *ngIf="country.summary?.assets?.length; else noAssets"
              [market]="country.market" [assets]="country.summary!.assets" [editable]="true"
              [label]="country.market + ' portfolio table'"
              (edit)="openEntryDialog(country.market, $event)"></app-asset-breakdown-table>
            <ng-template #noAssets>
              <p class="state-note">
                {{ emptyText(country) }}
                <button type="button" class="primary-button" *ngIf="country.summary && !country.summary.assets.length"
                  (click)="openEntryDialog(country.market)">Add entries</button>
              </p>
            </ng-template>
          </div>
        </section>

        <app-sector-allocation [states]="holdings()"></app-sector-allocation>

        <app-stock-holdings-panel *ngFor="let country of countries; trackBy: trackMarket" [market]="country.market"></app-stock-holdings-panel>
      </div>

      <app-portfolio-entry-dialog *ngIf="entryDialog as target"
        [market]="target.market" [focusCode]="target.code"
        (closed)="entryDialog = null" (saved)="onEntriesSaved(target.market)"></app-portfolio-entry-dialog>
    </app-shell>
  `,
  styles: [`
    .data-note,.state-note { color:var(--muted); font-size:.75rem; }
    .state-note { margin:0 0 18px; }
    .panel-block { padding:20px; }
    .panel-header { margin-bottom:16px; }
    .panel-header h2 { margin:7px 0 0; font-size:1.2rem; }
    .portfolios-panel { margin-bottom:18px; }
    .portfolio-table + .portfolio-table { margin-top:26px; }
    .portfolio-table h3 { display:flex; align-items:baseline; gap:10px; margin:0 0 10px; font-size:1rem; }
    @media(max-width:620px) { .panel-block { padding:15px; } }
  `],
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
