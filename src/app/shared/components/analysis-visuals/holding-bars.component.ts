import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { AddToWatchlistComponent } from '../add-to-watchlist/add-to-watchlist.component';
import { StockLinkComponent } from '../stock-link/stock-link.component';

export interface HoldingWeight {
  name: string | null;
  symbol: string | null;
  weightPercent: number | null;
  note?: string | null;
}

/** The largest holdings of a fund, each with its weight as a bar against the largest one. */
@Component({
  selector: 'app-holding-bars',
  standalone: true,
  imports: [StockLinkComponent, AddToWatchlistComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (item of holdings(); track $index) {
        <li>
          <span class="label">
            <app-stock-link [market]="market()" [symbol]="item.symbol">{{ item.name || item.symbol }}</app-stock-link>
            @if (item.name && item.symbol) {
              <span class="symbol"
                ><app-stock-link [market]="market()" [symbol]="item.symbol">{{ item.symbol }}</app-stock-link></span
              >
            }
            @if (item.symbol) {
              <app-add-to-watchlist [market]="market()" [symbol]="item.symbol" [name]="item.name" />
            }
            @if (item.note) {
              <small>{{ item.note }}</small>
            }
          </span>
          <span class="bar-line">
            <span class="plot" aria-hidden="true">
              <i
                class="bar"
                data-series="0"
                [hidden]="!item.weightPercent"
                [style.width.%]="((item.weightPercent ?? 0) / largest()) * 100"
              ></i>
            </span>
            <strong>{{ item.weightPercent === null ? '—' : item.weightPercent + '%' }}</strong>
          </span>
        </li>
      }
    </ul>
  `,
  styleUrls: ['./bar-rows.scss'],
  styles: [
    `
      li {
        grid-template-columns: minmax(150px, 3fr) minmax(0, 5fr);
      }
      .symbol {
        margin-left: 6px;
        color: var(--color-text-muted);
      }
      @media (max-width: 620px) {
        li {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class HoldingBarsComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly holdings = input.required<readonly HoldingWeight[]>();
  protected readonly largest = computed(() => Math.max(0, ...this.holdings().map((item) => item.weightPercent ?? 0)) || 1);
}
