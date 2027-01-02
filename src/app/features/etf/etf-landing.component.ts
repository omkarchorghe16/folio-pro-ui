import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { LatestAnalysis } from '../../core/ai/latest-analyses.service';
import { Etf, EtfGroup, EtfMarket } from '../../core/etf/etf.models';
import { SavedPrice, SavedPricesService } from '../../core/market/saved-prices.service';
import { formatDate } from '../../core/preferences/display-format';
import { ResearchMarket } from '../../core/sectors/sector-research.models';
import { LandingCardComponent, LandingRow } from '../../shared/components/landing/landing-card.component';
import { LatestAnalysesComponent } from '../../shared/components/landing/latest-analyses.component';
import { formatPercent, formatPrice } from '../ipo/ipo-view';
import { etfTitle, moversOf } from './etf-landing';

/**
 * What the ETFs page shows before something is picked: favorites, the largest changes of the last saved trading day and the
 * newest analyses. Prices are the saved ones with their day; nothing here calls an AI or a price provider.
 */
@Component({
  selector: 'app-etf-landing',
  standalone: true,
  imports: [LandingCardComponent, LatestAnalysesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="landing-cards">
      <app-landing-card
        heading="Your favorite ETFs"
        [rows]="favoriteRows()"
        emptyText="No favorite ETF yet. Press the star of an ETF in the list."
        (opened)="etfOpened.emit(+$event)"
      />
      <app-landing-card
        heading="Your favorite ETF types"
        [rows]="typeRows()"
        emptyText="No favorite type yet. Press the star of a type in the list."
        (opened)="typeOpened.emit(+$event)"
      />
      <app-landing-card
        heading="Top risers"
        [hint]="moversHint()"
        [rows]="riserRows()"
        [loading]="prices.isLoading()"
        [error]="priceError()"
        emptyText="No saved prices to compare."
        (opened)="etfOpened.emit(+$event)"
      />
      <app-landing-card
        heading="Top fallers"
        [hint]="moversHint()"
        [rows]="fallerRows()"
        [loading]="prices.isLoading()"
        [error]="priceError()"
        emptyText="No saved prices to compare."
        (opened)="etfOpened.emit(+$event)"
      />
      <app-latest-analyses class="wide" area="ETFS" [market]="researchMarket()" [titleOf]="titleOf" (opened)="openAnalysis($event)" />
    </div>
  `,
})
export class EtfLandingComponent {
  readonly market = input.required<EtfMarket>();
  readonly etfs = input.required<readonly Etf[]>();
  readonly types = input.required<readonly EtfGroup[]>();
  readonly etfOpened = output<number>();
  readonly typeOpened = output<number>();

  protected readonly researchMarket = computed((): ResearchMarket => (this.market() === 'India' ? 'INDIA' : 'US'));
  private readonly etfBySymbol = computed(() => new Map(this.etfs().map((etf) => [etf.symbol, etf])));
  private readonly savedPrices = inject(SavedPricesService);
  /** Asked again only when the list of tickers changes, not when a star does. */
  private readonly symbols = computed(() => this.etfs().map(({ symbol }) => symbol), { equal: (a, b) => a.join() === b.join() });
  protected readonly prices = rxResource({
    params: () => ({ market: this.researchMarket(), symbols: this.symbols() }),
    stream: ({ params }) => this.savedPrices.listSavedPrices(params.market, params.symbols),
  });
  private readonly priceList = computed(() => (this.prices.hasValue() ? this.prices.value() : []));
  private readonly priceBySymbol = computed(() => new Map(this.priceList().map((price) => [price.symbol, price])));
  protected readonly priceError = computed(() => (this.prices.error() ? 'The saved prices could not be loaded.' : ''));

  private readonly movers = computed(() => moversOf(this.priceList()));
  protected readonly moversHint = computed(() => {
    const day = this.movers().day;
    return day ? `Saved prices of ${formatDate(day)}` : '';
  });
  protected readonly riserRows = computed(() => this.moverRows(this.movers().risers));
  protected readonly fallerRows = computed(() => this.moverRows(this.movers().fallers));
  protected readonly favoriteRows = computed(() =>
    this.etfs()
      .filter((etf) => etf.favorite)
      .sort((first, second) => first.symbol.localeCompare(second.symbol))
      .map((etf) => this.priceRow(etf, this.priceBySymbol().get(etf.symbol), true)),
  );
  protected readonly typeRows = computed(() =>
    this.types()
      .filter((type) => type.favorite)
      .map((type): LandingRow => ({
        id: `${type.id}`,
        title: type.name,
        value: `${type.etfIds.length} ${type.etfIds.length === 1 ? 'ETF' : 'ETFs'}`,
      })),
  );

  protected readonly titleOf = (analysis: LatestAnalysis): string | null => {
    if (analysis.kind === 'ETF_TYPE') {
      return this.typeOf(analysis)?.name ?? null;
    }
    const etf = this.etfBySymbol().get(analysis.key);
    return etf ? etfTitle(etf) : null;
  };

  protected openAnalysis(analysis: LatestAnalysis): void {
    const type = analysis.kind === 'ETF_TYPE' ? this.typeOf(analysis) : undefined;
    const etf = analysis.kind === 'ETF' ? this.etfBySymbol().get(analysis.key) : undefined;
    if (type) {
      this.typeOpened.emit(type.id);
    } else if (etf) {
      this.etfOpened.emit(etf.id);
    }
  }

  private typeOf(analysis: LatestAnalysis): EtfGroup | undefined {
    return this.types().find((type) => type.name.toLowerCase() === analysis.key.toLowerCase());
  }

  private moverRows(prices: readonly SavedPrice[]): LandingRow[] {
    return prices.flatMap((price) => {
      const etf = this.etfBySymbol().get(price.symbol);
      return etf ? [this.priceRow(etf, price, false)] : [];
    });
  }

  private priceRow(etf: Etf, price: SavedPrice | undefined, withDay: boolean): LandingRow {
    const change = price?.changePercentage;
    const day = price && withDay ? `Price of ${formatDate(price.priceDate)}` : '';
    return {
      id: `${etf.id}`,
      title: etf.symbol,
      value: price
        ? [formatPrice(price.price, this.market() === 'India' ? 'INR' : 'USD'), change === undefined ? '' : formatPercent(change)]
            .filter(Boolean)
            .join(' · ')
        : '—',
      trend: change ? (change > 0 ? 'up' : 'down') : null,
      note: [etf.name, day].filter(Boolean).join(' · '),
    };
  }
}
