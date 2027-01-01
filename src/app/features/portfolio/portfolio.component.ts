import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { HoldingDatesService } from '../../core/holding-dates/holding-dates.service';
import { Component, OnInit, computed, effect, inject, signal, viewChildren } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { PrivacyToggleComponent } from '../../shared/components/privacy-toggle/privacy-toggle.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { TabBarComponent } from '../../shared/ui/tab-bar.component';
import { AmountPrivacy } from '../../shared/state/amount-privacy';
import { CollapsedSections } from '../../shared/state/collapsed-sections';
import { AssetBreakdownTableComponent } from '../dashboard/asset-breakdown-table.component';
import { HoldingDatesCardComponent } from '../dashboard/holding-dates-card.component';
import { EtfEstimates } from '../dashboard/etf-estimates';
import { HoldingFactsStore } from '../dashboard/holding-facts-store';
import { PortfolioEntryDialogComponent } from '../dashboard/portfolio-entry-dialog.component';
import { CountryPortfolio, MARKETS, PortfolioStore } from '../dashboard/portfolio-store';
import { HoldingsState } from '../dashboard/sector-allocation-calculations';
import { SectorAllocationComponent } from '../dashboard/sector-allocation.component';
import { SizePicks } from '../dashboard/size-picks';
import { StockHoldingsPanelComponent } from '../dashboard/stock-holdings-panel.component';
import { CalculatorsComponent } from './calculators/calculators.component';
import { GoalsComponent } from './goals/goals.component';
import { FundPortfolioStore } from './mutual-funds/fund-portfolio-store';
import { FundsPanelComponent } from './mutual-funds/funds-panel.component';
import { FundsWidgetComponent } from './mutual-funds/funds-widget.component';
import { HoldingsAnalysisComponent } from './holdings/holdings-analysis.component';
import { HoldingsImportComponent } from './import/holdings-import.component';
import { StockPatternsCardComponent } from './patterns/stock-patterns-card.component';
import { SoldStocksComponent } from './holdings/sold-stocks.component';
import { PortfolioGoals } from './insights/portfolio-goals';
import { PortfolioInsightsComponent } from './insights/portfolio-insights.component';

interface EntryDialogTarget {
  market: WatchlistMarket;
  /** Asset type or sub asset type to focus. */
  code: string | null;
}

/** Everything about the person's portfolio in tabs: asset types, allocation, what to rebalance, performance and the holdings. */
@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [
    ShellComponent,
    AssetBreakdownTableComponent,
    CalculatorsComponent,
    FundsPanelComponent,
    FundsWidgetComponent,
    GoalsComponent,
    HoldingDatesCardComponent,
    HoldingsAnalysisComponent,
    HoldingsImportComponent,
    PortfolioEntryDialogComponent,
    PortfolioInsightsComponent,
    PrivacyToggleComponent,
    SectorAllocationComponent,
    SoldStocksComponent,
    StockHoldingsPanelComponent,
    StockPatternsCardComponent,
    TabBarComponent,
  ],
  providers: [
    AmountPrivacy,
    CollapsedSections,
    EtfEstimates,
    FundPortfolioStore,
    HoldingFactsStore,
    PortfolioGoals,
    PortfolioStore,
    SizePicks,
  ],
  templateUrl: './portfolio.component.html',
  styleUrl: './portfolio.component.scss',
})
export class PortfolioComponent implements OnInit {
  entryDialog: EntryDialogTarget | null = null;
  readonly importing = signal(false);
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
  readonly shownMarkets = computed(() => MARKETS.filter((market) => this.features.allowsMarket('portfolio', market)));
  readonly countries = computed(() =>
    this.shownMarkets().map((market) =>
      this.store.view(market, this.holdings()[market], market === 'India' && this.showsFunds() ? this.funds.heldFunds() : undefined),
    ),
  );
  /** Mutual funds are Indian, and only for who may open that page. */
  readonly showsFunds = computed(() => this.shownMarkets().includes('India') && this.features.isEnabled('mutual-funds'));
  readonly tabs = computed(() => [
    { id: 'all', label: 'All portfolios' },
    { id: 'allocation', label: 'Sectors & company size' },
    { id: 'rebalance', label: 'Rebalance' },
    { id: 'performance', label: 'Performance & risk' },
    ...this.shownMarkets().map((market) => ({ id: this.holdingsTab(market), label: `${market} holdings` })),
    ...(this.showsFunds() ? [{ id: 'mutual-funds', label: 'Mutual funds' }] : []),
    { id: 'goals', label: 'Goals' },
    { id: 'calculators', label: 'Calculators' },
  ]);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly query = toSignal(this.route.queryParamMap);
  /** The open tab is part of the address, so a refresh or a bookmark opens it again. */
  readonly activeTab = computed(() => {
    const asked = this.query()?.get('tab');
    return this.tabs().find(({ id }) => id === asked)?.id ?? 'all';
  });
  /** The country of the open holdings tab, for the import; else the first. */
  readonly openMarket = computed(
    () => this.shownMarkets().find((market) => this.holdingsTab(market) === this.activeTab()) ?? this.shownMarkets()[0],
  );
  private readonly funds = inject(FundPortfolioStore);
  private readonly holdingPanels = viewChildren(StockHoldingsPanelComponent);

  constructor() {
    const factsStore = inject(HoldingFactsStore);
    effect(() => factsStore.states.set(this.holdings()));
    const holdingDates = inject(HoldingDatesService);
    effect(() => {
      for (const panel of this.holdingPanels()) {
        if (!panel.loading() && !panel.error()) {
          holdingDates.holdingsChanged(
            panel.market(),
            panel.holdings().map(({ symbol }) => symbol),
          );
        }
      }
    });
  }

  ngOnInit(): void {
    this.shownMarkets().forEach((market) => this.store.load(market));
    if (this.showsFunds()) {
      this.funds.load();
    }
  }

  /** Back leaves the page instead of going through the tabs one by one. */
  openTab(tab: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab }, replaceUrl: true });
  }

  holdingsTab(market: WatchlistMarket): string {
    return `${market.toLowerCase()}-holdings`;
  }

  /** Shows the imported holdings; every other tab reads them from the same table. */
  onImported(market: WatchlistMarket): void {
    this.importing.set(false);
    this.holdingPanels()
      .find((panel) => panel.market() === market)
      ?.loadHoldings();
    this.openTab(this.holdingsTab(market));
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
