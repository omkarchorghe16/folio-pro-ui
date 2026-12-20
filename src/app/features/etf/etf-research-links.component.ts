import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { EtfMarket } from '../../core/etf/etf.models';
import { UsSymbolsService } from '../../core/market/us-symbols.service';
import { ResearchLinksComponent } from '../../shared/components/research-links/research-links.component';

/**
 * The research sites of the picked ETF, the same as on the watchlists. Most US ETFs are not listed on NASDAQ, so
 * the listing exchange is looked up for the sites that need it in their address.
 */
@Component({
  selector: 'app-etf-research-links',
  standalone: true,
  imports: [ResearchLinksComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }',
  template: `<app-research-links [market]="market()" [symbol]="symbol()" [name]="name()" [isEtf]="true" [exchange]="exchange()" />`,
})
export class EtfResearchLinksComponent {
  readonly market = input.required<EtfMarket>();
  readonly symbol = input.required<string>();
  readonly name = input<string | null>(null);

  private readonly usSymbolsService = inject(UsSymbolsService);
  private readonly etf = computed(() => ({ market: this.market(), symbol: this.symbol().trim().toUpperCase() }));

  readonly exchange = toSignal(
    toObservable(this.etf).pipe(
      switchMap(({ market, symbol }) =>
        market !== 'US'
          ? of(null)
          : this.usSymbolsService.search(symbol, 5).pipe(
              map((symbols) => symbols.find((found) => found.symbol === symbol)?.exchange ?? null),
              // The links still work without it, except that Google Finance assumes NASDAQ.
              catchError(() => of(null)),
              // Never shows the previous ETF's exchange while this one is looked up.
              startWith(null),
            ),
      ),
    ),
    { initialValue: null },
  );
}
