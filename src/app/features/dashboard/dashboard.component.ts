import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import {
  Currency,
  PortfolioAssetSummary,
  PortfolioEntriesSummary,
} from '../../core/portfolio/portfolio-entries.models';
import { MetricCardModel, WatchlistMarket } from '../../core/portfolio/wealth.models';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { PrivacyToggleComponent } from '../../shared/components/privacy-toggle/privacy-toggle.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AmountPrivacy } from '../../shared/state/amount-privacy';
import { SourceChange } from './asset-breakdown-table.component';
import { MISSING, formatMoney, formatSignedMoney, formatSignedPercent } from './dashboard-format';
import { HoldingStatesService } from './holding-states.service';
import { PortfolioEntryDialogComponent } from './portfolio-entry-dialog.component';
import { CountryPortfolio, MARKETS, PortfolioStore } from './portfolio-store';
import { PortfolioViewDialogComponent } from './portfolio-view-dialog.component';
import { HoldingsState } from './sector-allocation-calculations';

/** One country's portfolio as shown on the dashboard. */
interface CountryView extends CountryPortfolio {
  metrics: MetricCardModel[];
  /** Where Stocks and ETFs come from, in words; empty when nothing is held. */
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
    CommonModule, ShellComponent, MetricCardComponent, PortfolioEntryDialogComponent, PortfolioViewDialogComponent,
    PrivacyToggleComponent,
  ],
  providers: [AmountPrivacy, PortfolioStore],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  entryDialog: EntryDialogTarget | null = null;
  /** Country shown in the breakdown popup. */
  readonly viewedMarket = signal<WatchlistMarket | null>(null);

  private readonly store = inject(PortfolioStore);
  private readonly privacy = inject(AmountPrivacy);
  private readonly holdingStates = inject(HoldingStatesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly holdings = signal<Partial<Record<WatchlistMarket, HoldingsState>>>({});
  private readonly holdingRequests: Partial<Record<WatchlistMarket, Subscription>> = {};

  readonly countries = computed<CountryView[]>(() => MARKETS.map((market) => {
    const country = this.store.view(market, this.holdings()[market]);
    return { ...country, metrics: this.toMetrics(country), sourceText: sourceText(country) };
  }));

  ngOnInit(): void {
    MARKETS.forEach((market) => this.loadCountry(market));
  }

  loadCountry(market: WatchlistMarket): void {
    this.store.load(market);
    this.holdingRequests[market]?.unsubscribe();
    this.holdingRequests[market] = this.holdingStates.watch(market)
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

  private toMetrics({ summary, currency, sources }: CountryPortfolio): MetricCardModel[] {
    const totals: PortfolioEntriesSummary['totals'] = summary?.totals;
    if (!totals) {
      return [];
    }
    const hasMonthlyReturn = totals.monthlyReturnPercent !== null && totals.monthlyReturnPercent !== undefined;
    const fromHoldings = Object.values(sources).some((value) => value.source === 'holdings');
    const noReturnReason = fromHoldings ? 'not tracked for holdings' : 'needs the previous month';
    const profitTone = this.tone(totals.profit);
    const returnTone = this.tone(totals.monthlyReturnPercent);
    const comparedToInvested = { up: 'more than invested', down: 'less than invested', neutral: 'same as invested' }[profitTone];
    return [
      { title: 'Net worth', value: this.money(totals.currentValue, currency), change: currency, tone: 'neutral', valueTone: profitTone, detail: comparedToInvested },
      { title: 'Total invested', value: this.money(totals.investedAmount, currency), change: currency, tone: 'neutral', valueTone: 'neutral', detail: 'cost of what you hold' },
      { title: 'Total profit', value: this.privacy.mask(formatSignedMoney(totals.profit, currency)), change: formatSignedPercent(totals.profitPercent), tone: profitTone, valueTone: profitTone, detail: 'value minus invested' },
      { title: 'Monthly return', value: formatSignedPercent(totals.monthlyReturnPercent), change: currency, tone: 'neutral', valueTone: returnTone, detail: hasMonthlyReturn ? 'without new money' : noReturnReason },
    ];
  }

  private tone(value: number | null | undefined): MetricCardModel['tone'] {
    return !value ? 'neutral' : value > 0 ? 'up' : 'down';
  }
}

function sourceText({ sources }: CountryPortfolio): string {
  return Object.entries(sources)
    .map(([type, value]) => `${type === 'ETFS' ? 'ETFs' : 'Stocks'} from ${value.source === 'holdings' ? 'your holdings' : 'your amount'}`)
    .join(' · ');
}
