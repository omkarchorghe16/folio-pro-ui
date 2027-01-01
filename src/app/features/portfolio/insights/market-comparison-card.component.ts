import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { INDEX_SYMBOL, StockHistory, StockHistoryService } from '../../../core/market/stock-history.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { formatDate } from '../../../core/preferences/display-format';
import { Choice, ChoiceToggleComponent } from '../../../shared/ui/choice-toggle.component';
import { formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { HoldingRow } from '../../dashboard/holding-calculations';
import { ComparisonPoint, HeldShares, PERIODS, compareWithMarket } from './market-comparison';

const WIDTH = 900;
const HEIGHT = 220;
const MARGIN = 12;

interface Loaded {
  histories: ReadonlyMap<string, StockHistory>;
  isLoading: boolean;
  isFailed: boolean;
}

const LOADING: Loaded = { histories: new Map(), isLoading: true, isFailed: false };

/** How the stocks and ETFs held today did over a period against the S&P 500 or the Nifty 50, together and one by one. */
@Component({
  selector: 'app-market-comparison-card',
  standalone: true,
  imports: [ChoiceToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './market-comparison-card.component.html',
  styleUrls: ['./insight-card.scss', './market-comparison-card.component.scss'],
})
export class MarketComparisonCardComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly rows = input.required<readonly HoldingRow[]>();

  protected readonly periods: readonly Choice<number>[] = PERIODS.map(({ months, label }) => ({ value: months, label }));
  protected readonly months = signal<number>(12);
  protected readonly percent = formatSignedPercent;
  protected readonly tone = gainClass;
  protected readonly indexName = computed(() => (this.market() === 'US' ? 'S&P 500' : 'Nifty 50'));
  protected readonly periodName = computed(() => PERIODS.find(({ months }) => months === this.months())?.label ?? '');

  private readonly historyService = inject(StockHistoryService);
  private readonly held = computed<HeldShares[]>(() =>
    this.rows().flatMap(({ holding }) => (holding.quantity ? [{ symbol: holding.symbol, quantity: holding.quantity }] : [])),
  );
  /** Changes only when other stocks are held, not with every new price. */
  private readonly asked = computed(() => ({ market: this.market(), symbols: this.held().map(({ symbol }) => symbol) }), {
    equal: (first, second) => first.market === second.market && first.symbols.join() === second.symbols.join(),
  });
  protected readonly loaded = toSignal(
    toObservable(this.asked).pipe(
      switchMap(({ market, symbols }) =>
        this.historyService.watch(market, [INDEX_SYMBOL, ...symbols]).pipe(
          map(({ rows, refreshing }): Loaded => ({
            histories: new Map(rows.map((row) => [row.symbol, row])),
            isLoading: refreshing.length > 0,
            isFailed: false,
          })),
          catchError((error: unknown) => {
            console.error('[Market comparison] Could not load the price history', error);
            return of<Loaded>({ ...LOADING, isLoading: false, isFailed: true });
          }),
          startWith(LOADING),
        ),
      ),
    ),
    { initialValue: LOADING },
  );
  protected readonly comparison = computed(() => compareWithMarket(this.held(), this.loaded().histories, this.months(), new Date()));
  protected readonly ahead = computed(() => {
    const comparison = this.comparison();
    return comparison ? comparison.holdings - comparison.index : 0;
  });
  protected readonly verdict = computed(() => {
    const points = `${Math.abs(this.ahead()).toFixed(2)} percentage points`;
    return Math.abs(this.ahead()) < 0.005
      ? `Your holdings did the same as the ${this.indexName()}`
      : `Your holdings did ${this.ahead() > 0 ? 'better' : 'worse'} than the ${this.indexName()}, by ${points}`;
  });

  protected readonly chart = computed(() => {
    const points = this.comparison()?.points ?? [];
    const values = points.flatMap(({ holdings, index }) => [holdings, index]);
    const low = Math.min(0, ...values);
    const range = Math.max(0, ...values) - low || 1;
    const y = (value: number): number => HEIGHT - MARGIN - ((value - low) / range) * (HEIGHT - 2 * MARGIN);
    const line = (of: (point: ComparisonPoint) => number): string =>
      `M${points.map((point, week) => `${((week / (points.length - 1)) * WIDTH).toFixed(1)} ${y(of(point)).toFixed(1)}`).join(' L')}`;
    return {
      zero: y(0),
      holdings: line(({ holdings }) => holdings),
      index: line(({ index }) => index),
      from: formatDate(points[0]?.date),
      to: formatDate(points.at(-1)?.date),
    };
  });

  /** The widest bar of the list fills its half of the track. */
  private readonly widest = computed(() => Math.max(...(this.comparison()?.returns ?? []).map(({ ahead }) => Math.abs(ahead)), 0.01));

  protected barWidth(ahead: number): number {
    return (Math.abs(ahead) / this.widest()) * 50;
  }
}
