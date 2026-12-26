import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StockOrderBook } from '../../../core/watchlists/stock-analysis.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';

/** The company's order book: the figure, how it compares with a year's revenue and the market value, and its history. */
@Component({
  selector: 'app-order-book-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './order-book-card.component.scss',
  template: `
    <section class="card research-card">
      <h4>
        Order book
        @if (book().asOf) {
          <span class="tile-note"> as of {{ book().asOf }}</span>
        }
      </h4>
      <p class="amount">{{ money(book().amount) }}</p>
      @if (book().yearsOfRevenue !== null || book().percentOfMarketValue !== null) {
        <dl>
          @if (book().yearsOfRevenue; as years) {
            <div>
              <dt>Years of revenue it covers</dt>
              <dd>{{ years }}×</dd>
              <!-- Full bar at three years. -->
              <dd class="meter" aria-hidden="true"><span [style.width.%]="share(years, 3)"></span></dd>
            </div>
          }
          @if (book().percentOfMarketValue; as percent) {
            <div>
              <dt>Compared with the market value</dt>
              <dd>{{ percent }}%</dd>
              <dd class="meter" aria-hidden="true"><span [style.width.%]="share(percent, 100)"></span></dd>
            </div>
          }
        </dl>
      }
      @if (bars().length) {
        <ul class="history" aria-label="Order book over time">
          @for (bar of bars(); track $index) {
            <li>
              <span>{{ bar.period }}</span>
              <span class="meter" aria-hidden="true"><span [style.width.%]="bar.size"></span></span>
              <span>{{ money(bar.amount) }}</span>
            </li>
          }
        </ul>
      }
      @if (book().note) {
        <p class="research-note">{{ book().note }}</p>
      }
    </section>
  `,
})
export class OrderBookCardComponent {
  readonly book = input.required<StockOrderBook>();
  readonly market = input.required<WatchlistMarket>();

  readonly bars = computed(() => {
    const history = this.book().history;
    const largest = Math.max(0, ...history.map((point) => point.amount ?? 0));
    return history.map((point) => ({ ...point, size: this.share(point.amount ?? 0, largest) }));
  });

  share(value: number, full: number): number {
    return full > 0 ? Math.min(100, Math.max(0, (value / full) * 100)) : 0;
  }

  money(amount: number | null): string {
    if (amount === null) {
      return '—';
    }
    return this.market() === 'India' ? `₹${amount.toLocaleString('en-IN')} Cr` : `US$${amount.toLocaleString('en-US')} billion`;
  }
}
