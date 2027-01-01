import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney } from '../../dashboard/dashboard-format';
import { PatternsCardComponent } from '../patterns/patterns-card.component';
import { fundPairs } from './fund-overlap';
import { fundPatterns } from './fund-patterns';
import { FundPortfolioStore } from './fund-portfolio-store';

/** The patterns in the person's mutual funds. */
@Component({
  selector: 'app-fund-patterns-card',
  standalone: true,
  imports: [PatternsCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-patterns-card
      headingId="fund-patterns-heading"
      intro="Common mistakes with mutual funds, checked against yours."
      [patterns]="patterns()"
    ></app-patterns-card>
  `,
})
export class FundPatternsCardComponent {
  private readonly store = inject(FundPortfolioStore);
  private readonly mask = injectAmountMask();

  readonly patterns = computed(() =>
    fundPatterns({
      positions: this.store.held(),
      sold: this.store.sold(),
      funds: this.store.funds(),
      pairs: fundPairs(this.store.held()),
      money: (amount) => this.mask(formatMoney(amount, 'INR')),
    }),
  );
}
