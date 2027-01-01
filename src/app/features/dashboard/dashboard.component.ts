import { changeTone } from '../../core/format/change-tone';
import { CommonModule } from '@angular/common';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Currency, PortfolioAssetSummary, PortfolioEntriesSummary } from '../../core/portfolio/portfolio-entries.models';
import { MetricCardModel, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { PrivacyToggleComponent } from '../../shared/components/privacy-toggle/privacy-toggle.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AmountPrivacy } from '../../shared/state/amount-privacy';
import { SourceChange } from './asset-breakdown-table.component';
import { FundPortfolioStore } from '../portfolio/mutual-funds/fund-portfolio-store';
import { MISSING, formatMoney, formatShare, formatSignedMoney, formatSignedPercent } from './dashboard-format';
import { HoldingDatesCardComponent } from './holding-dates-card.component';
import { HoldingStatesService } from './holding-states.service';
import { PortfolioEntryDialogComponent } from './portfolio-entry-dialog.component';
import { CountryPortfolio, HELD_NAMES, MARKETS, PortfolioStore } from './portfolio-store';
import { HeldAssetType } from './portfolio-valuation';
import { PortfolioViewDialogComponent } from './portfolio-view-dialog.component';
import { HoldingsState } from './sector-allocation-calculations';

/** One country's portfolio as shown on the dashboard. */
interface CountryView extends CountryPortfolio {
  metrics: MetricCardModel[];
  /** Where Stocks, ETFs and Mutual funds come from, in words; empty when nothing is held. */
  sourceText: string;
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
    CommonModule,
    ShellComponent,
    HoldingDatesCardComponent,
    MetricCardComponent,
    PortfolioEntryDialogComponent,
    PortfolioViewDialogComponent,
    PrivacyToggleComponent,
  ],
  providers: [AmountPrivacy, FundPortfolioStore, PortfolioStore],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  entryDialog: EntryDialogTarget | null = null;
  /** Country shown in the breakdown popup. */
  readonly viewedMarket = signal<WatchlistMarket | null>(null);

  private readonly store = inject(PortfolioStore);
  private readonly funds = inject(FundPortfolioStore);
  private readonly privacy = inject(AmountPrivacy);
  private readonly holdingStates = inject(HoldingStatesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly holdings = signal<Partial<Record<WatchlistMarket, HoldingsState>>>({});
  private readonly holdingRequests: Partial<Record<WatchlistMarket, Subscription>> = {};

  private readonly features = inject(FeatureFlagsService);
  /** The countries the person's role may use on this page. */
  private readonly shownMarkets = computed(() => MARKETS.filter((market) => this.features.allowsMarket('dashboard', market)));
  /** Mutual funds are Indian, and only for who may open that page. */
  readonly showsFunds = computed(() => this.shownMarkets().includes('India') && this.features.isEnabled('mutual-funds'));

  readonly countries = computed<CountryView[]>(() =>
    this.shownMarkets().map((market) => {
      const country = this.store.view(market, this.holdings()[market], this.hasFunds(market) ? this.funds.heldFunds() : undefined);
      return { ...country, metrics: this.toMetrics(country), sourceText: sourceText(country) };
    }),
  );

  ngOnInit(): void {
    this.shownMarkets().forEach((market) => this.loadCountry(market));
  }

  loadCountry(market: WatchlistMarket): void {
    this.store.load(market);
    if (this.hasFunds(market)) {
      this.funds.load();
    }
    this.holdingRequests[market]?.unsubscribe();
    this.holdingRequests[market] = this.holdingStates
      .watch(market)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => this.holdings.update((all) => ({ ...all, [market]: state })));
  }

  /** After a delete in the popup: the holdings have not changed, and reloading them would close it. */
  reloadEntries(market: WatchlistMarket): void {
    this.store.load(market);
  }

  get viewed(): CountryView | null {
    return this.countries().find((country) => country.market === this.viewedMarket()) ?? null;
  }

  money(value: number | null | undefined, currency: Currency): string {
    return this.privacy.mask(formatMoney(value, currency));
  }

  changeSource(market: WatchlistMarket, change: SourceChange): void {
    this.store.setManual(market, change.assetType, change.manual);
  }

  editFromView(market: WatchlistMarket, code: string): void {
    this.viewedMarket.set(null);
    this.openEntryDialog(market, code);
  }

  openEntryDialog(market: WatchlistMarket, code: string | null = null): void {
    this.entryDialog = { market, code };
  }

  onEntriesSaved(market: WatchlistMarket, typed: string[]): void {
    this.entryDialog = null;
    this.store.entriesSaved(market, typed);
  }

  isEmpty(country: CountryView): boolean {
    return !!country.summary && !country.summary.totals;
  }

  emptyText(country: CountryView): string {
    return country.summary ? 'No entries yet.' : country.error ? 'Not available.' : 'Loading…';
  }

  allocation(asset: PortfolioAssetSummary): string {
    return asset.allocationPercent === null || asset.allocationPercent === undefined ? MISSING : formatShare(asset.allocationPercent);
  }

  trackMarket(_index: number, country: CountryView): string {
    return country.market;
  }

  trackAsset(_index: number, asset: PortfolioAssetSummary): string {
    return asset.assetType;
  }

  private hasFunds(market: WatchlistMarket): boolean {
    return market === 'India' && this.showsFunds();
  }

  private toMetrics({ summary, currency }: CountryPortfolio): MetricCardModel[] {
    const totals: PortfolioEntriesSummary['totals'] = summary?.totals;
    if (!totals) {
      return [];
    }
    const profitTone = this.tone(totals.profit);
    return [
      {
        title: 'Net worth',
        value: this.money(totals.currentValue, currency),
        currency,
        change: '',
        tone: 'neutral',
        valueTone: profitTone,
      },
      {
        title: 'Total invested',
        value: this.money(totals.investedAmount, currency),
        currency,
        change: '',
        tone: 'neutral',
        valueTone: 'neutral',
      },
      {
        title: 'Total profit',
        value: this.privacy.mask(formatSignedMoney(totals.profit, currency)),
        currency,
        change: formatSignedPercent(totals.profitPercent),
        tone: profitTone,
        valueTone: profitTone,
      },
    ];
  }

  private tone(value: number | null | undefined): MetricCardModel['tone'] {
    return changeTone(value);
  }
}

function sourceText({ sources }: CountryPortfolio): string {
  return Object.entries(sources)
    .map(([type, value]) => `${HELD_NAMES[type as HeldAssetType]} from ${value.source === 'holdings' ? 'your holdings' : 'your amount'}`)
    .join(' · ');
}
