import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { Component, OnInit, computed, effect, inject, viewChildren } from '@angular/core';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { PrivacyToggleComponent } from '../../shared/components/privacy-toggle/privacy-toggle.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AmountPrivacy } from '../../shared/state/amount-privacy';
import { AssetBreakdownTableComponent } from '../dashboard/asset-breakdown-table.component';
import { HoldingFactsStore } from '../dashboard/holding-facts-store';
import { PortfolioEntryDialogComponent } from '../dashboard/portfolio-entry-dialog.component';
import { CountryPortfolio, MARKETS, PortfolioStore } from '../dashboard/portfolio-store';
import { HoldingsState } from '../dashboard/sector-allocation-calculations';
import { SectorAllocationComponent } from '../dashboard/sector-allocation.component';
import { SizePicks } from '../dashboard/size-picks';
import { StockHoldingsPanelComponent } from '../dashboard/stock-holdings-panel.component';
import { PortfolioGoals } from './insights/portfolio-goals';
import { PortfolioInsightsComponent } from './insights/portfolio-insights.component';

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
    ShellComponent,
    AssetBreakdownTableComponent,
    PortfolioEntryDialogComponent,
    PortfolioInsightsComponent,
    PrivacyToggleComponent,
    SectorAllocationComponent,
    StockHoldingsPanelComponent,
  ],
  providers: [AmountPrivacy, HoldingFactsStore, PortfolioGoals, PortfolioStore, SizePicks],
  templateUrl: './portfolio.component.html',
  styleUrl: './portfolio.component.scss',
})
export class PortfolioComponent implements OnInit {
  entryDialog: EntryDialogTarget | null = null;
  /** What the stocks & ETFs tables show, for the sector allocation and the Stocks and ETFs amounts. */
  readonly holdings = computed(() => {
    const states: Partial<Record<WatchlistMarket, HoldingsState>> = {};
    for (const panel of this.holdingPanels()) {
      states[panel.market()] = panel.state();
    }
    return states;
  });
  readonly store = inject(PortfolioStore);
  private readonly features = inject(FeatureFlagsService);
  /** The countries the person's role may use on this page. */
  private readonly shownMarkets = computed(() => MARKETS.filter((market) => this.features.allowsMarket('portfolio', market)));
  readonly countries = computed(() => this.shownMarkets().map((market) => this.store.view(market, this.holdings()[market])));
  private readonly holdingPanels = viewChildren(StockHoldingsPanelComponent);

  constructor() {
    const factsStore = inject(HoldingFactsStore);
    effect(() => factsStore.states.set(this.holdings()));
  }

  ngOnInit(): void {
    this.shownMarkets().forEach((market) => this.store.load(market));
  }

  openEntryDialog(market: WatchlistMarket, code: string | null = null): void {
    this.entryDialog = { market, code };
  }

  onEntriesSaved(market: WatchlistMarket, typed: string[]): void {
    this.entryDialog = null;
    this.store.entriesSaved(market, typed);
  }

  emptyText(country: CountryPortfolio): string {
    return country.summary ? 'No entries yet.' : country.error ? 'Not available.' : 'Loading…';
  }

  trackMarket(_index: number, country: CountryPortfolio): string {
    return country.market;
  }
}
