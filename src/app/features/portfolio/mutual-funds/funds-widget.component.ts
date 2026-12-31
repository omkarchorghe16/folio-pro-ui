import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney, formatSignedMoney, formatSignedPercent, gainClass } from '../../dashboard/dashboard-format';
import { FundPortfolioStore } from './fund-portfolio-store';
import { yearlyReturnText } from './fund-yearly-text';

/** The mutual funds in short, on the first tab of the Portfolio page. */
@Component({
  selector: 'app-funds-widget',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card funds-widget" aria-labelledby="funds-widget-heading">
      <header>
        <div>
          <span class="eyebrow">India · INR</span>
          <h2 id="funds-widget-heading">Mutual funds</h2>
        </div>
        @if (facts().length) {
          <button type="button" class="secondary-button" (click)="opened.emit()">Open mutual funds</button>
        }
      </header>
      @if (store.error()) {
        <p role="alert">{{ store.error() }} <button type="button" class="secondary-button" (click)="store.load()">Try again</button></p>
      }
      @if (facts().length) {
        <dl>
          @for (fact of facts(); track fact.label) {
            <div>
              <dt>{{ fact.label }}</dt>
              <dd [class]="fact.tone">{{ fact.value }}</dd>
            </div>
          }
        </dl>
        <p>The India portfolio above and the Dashboard use this value for Mutual funds, unless you chose your own amount there.</p>
      } @else if (store.loading()) {
        <p role="status">Loading your mutual funds…</p>
      } @else if (!store.error()) {
        <p>Nothing saved yet. Open a fund on the <a routerLink="/mutual-funds">Mutual Funds page</a> and choose Buy.</p>
      }
    </section>
  `,
  styleUrl: './funds-widget.component.scss',
})
export class FundsWidgetComponent {
  readonly opened = output<void>();
  readonly store = inject(FundPortfolioStore);
  private readonly mask = injectAmountMask();

  readonly facts = computed(() => {
    const totals = this.store.totals();
    const { invested, currentValue, profit, profitPercent, yearlyReturn, yearlyReturnState } = totals;
    const monthly = this.store.monthlySips();
    const { sales, profit: soldProfit } = this.store.soldTotals();
    const sold = sales
      ? [{ label: 'Profit from sales', value: this.mask(formatSignedMoney(soldProfit, 'INR')), tone: gainClass(soldProfit) }]
      : [];
    if (!this.store.positions().length) {
      return sold;
    }
    const tone = gainClass(profit);
    return [
      { label: 'Invested', value: this.mask(formatMoney(invested, 'INR')), tone: '' },
      { label: 'Current value', value: this.mask(formatMoney(currentValue, 'INR')), tone: '' },
      { label: 'Profit', value: this.mask(formatSignedMoney(profit, 'INR')), tone },
      { label: 'Profit %', value: formatSignedPercent(profitPercent), tone },
      { label: 'Yearly return', value: yearlyReturnText(totals), tone: yearlyReturnState === 'SHORT' ? tone : gainClass(yearlyReturn) },
      ...(monthly ? [{ label: 'SIPs per month', value: this.mask(formatMoney(monthly, 'INR')), tone: '' }] : []),
      { label: 'Funds', value: String(this.store.held().length), tone: '' },
      ...sold,
    ];
  });
}
