import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { BadgeComponent } from '../../../shared/ui/badge.component';
import { formatMoney, gainClass } from '../../dashboard/dashboard-format';
import { fundPairs } from './fund-overlap';
import { fundPatterns } from './fund-patterns';
import { FundPortfolioStore } from './fund-portfolio-store';

/** Five habits that cost money, each with what was found. A line opens to the funds or sales behind it. */
@Component({
  selector: 'app-fund-patterns-card',
  standalone: true,
  imports: [BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" aria-labelledby="fund-patterns-heading">
      <h2 id="fund-patterns-heading">Patterns to learn from</h2>
      <p class="note">Common mistakes with mutual funds, checked against yours. Facts to think about, not investment advice.</p>
      @for (pattern of patterns(); track pattern.title) {
        <details>
          <summary>
            <span class="text">
              <strong>{{ pattern.title }}</strong>
              <span>{{ pattern.finding }}</span>
            </span>
            @switch (pattern.tone) {
              @case ('watch') {
                <app-badge tone="warning">Worth a look</app-badge>
              }
              @case ('fine') {
                <app-badge tone="positive">Fine</app-badge>
              }
              @default {
                <app-badge>Nothing yet</app-badge>
              }
            }
            <span class="chevron" aria-hidden="true">›</span>
          </summary>
          @if (pattern.rows.length) {
            <ul>
              @for (row of pattern.rows; track row.key) {
                <li>
                  <span class="text">
                    <span>{{ row.name }}</span>
                    <small>{{ row.detail }}</small>
                  </span>
                  <span class="value" [class]="gain(row.sign)">{{ row.value }}</span>
                </li>
              }
            </ul>
          }
          <p class="note">{{ pattern.note }}</p>
        </details>
      }
    </section>
  `,
  styleUrl: './fund-patterns-card.component.scss',
})
export class FundPatternsCardComponent {
  private readonly store = inject(FundPortfolioStore);
  private readonly mask = injectAmountMask();
  readonly gain = gainClass;

  readonly patterns = computed(() =>
    fundPatterns({
      positions: this.store.positions(),
      sold: this.store.sold(),
      funds: this.store.funds(),
      pairs: fundPairs(this.store.positions()),
      money: (amount) => this.mask(formatMoney(amount, 'INR')),
    }),
  );
}
