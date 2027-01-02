import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Etf, EtfMarket } from '../../core/etf/etf.models';
import { SavedPricesService } from '../../core/market/saved-prices.service';
import { LandingCardComponent } from '../../shared/components/landing/landing-card.component';
import { priceRow } from './etf-landing';

/**
 * Shown under "No analysis yet" of an ETF: its last saved price and the other ETFs of its type. Most ETFs have no analysis, and
 * without this the panel looked the same for each of them. Nothing here calls an AI or a price provider.
 */
@Component({
  selector: 'app-etf-quick-look',
  standalone: true,
  imports: [LandingCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card research-card" [attr.aria-label]="'Price of ' + etf().symbol">
      <h3>{{ etf().symbol }}: last saved price</h3>
      @if (prices.error()) {
        <p class="research-error" role="alert">The saved prices could not be loaded.</p>
      } @else if (prices.isLoading()) {
        <p class="research-note">Loading…</p>
      } @else if (price()) {
        <p class="price" [attr.data-trend]="row().trend">{{ row().value }}</p>
        <p class="research-note">{{ row().note }}</p>
      } @else {
        <p class="research-note">No price is saved for {{ etf().symbol }} yet.</p>
      }
    </section>
    @if (otherRows().length) {
      <app-landing-card [heading]="'Other ETFs in ' + typeName()" [rows]="otherRows()" (opened)="opened.emit(+$event)" />
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-4);
    }
    .price {
      margin: 0;
      font-size: var(--text-lg);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .price[data-trend='up'] {
      color: var(--color-positive-text);
    }
    .price[data-trend='down'] {
      color: var(--color-danger-text);
    }
  `,
})
export class EtfQuickLookComponent {
  readonly market = input.required<EtfMarket>();
  readonly etf = input.required<Etf>();
  readonly typeName = input('');
  /** The ETFs of the type, with or without this one. */
  readonly typeEtfs = input<readonly Etf[]>([]);
  readonly opened = output<number>();

  private readonly savedPrices = inject(SavedPricesService);
  /** Compared by content: a click on a star makes new objects of the same ETFs, which must not load the prices again. */
  private readonly symbols = computed(() => [...new Set([...this.typeEtfs(), this.etf()].map(({ symbol }) => symbol))], {
    equal: (a, b) => a.join() === b.join(),
  });
  protected readonly prices = rxResource({
    params: () => ({ market: this.market(), symbols: this.symbols() }),
    stream: ({ params }) => this.savedPrices.listSavedPrices(params.market === 'India' ? 'INDIA' : 'US', params.symbols),
  });
  private readonly priceBySymbol = computed(
    () => new Map((this.prices.hasValue() ? this.prices.value() : []).map((price) => [price.symbol, price])),
  );
  protected readonly price = computed(() => this.priceBySymbol().get(this.etf().symbol));
  protected readonly row = computed(() => priceRow(this.etf(), this.price(), this.market(), true));
  protected readonly otherRows = computed(() =>
    this.typeEtfs()
      .filter(({ id }) => id !== this.etf().id)
      .map((etf) => priceRow(etf, this.priceBySymbol().get(etf.symbol), this.market(), true)),
  );
}
