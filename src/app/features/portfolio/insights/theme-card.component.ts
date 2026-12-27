import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatShare } from '../../dashboard/dashboard-format';
import { ValuedHolding, groupHoldings, technologyShare, themeOf } from './insight-calculations';

/** Stocks and ETFs that depend on the same thing, added up. */
@Component({
  selector: 'app-theme-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card insight" aria-labelledby="theme-heading">
      <h3 id="theme-heading">Theme exposure</h3>
      <p>
        Stocks and ETFs that depend on the same thing.
        @if (technology() > 0) {
          The technology themes together are <strong>{{ share(technology()) }}</strong>.
        }
      </p>
      <ul>
        @for (theme of themes(); track theme.name) {
          <li>
            <div class="line">
              <span
                ><strong>{{ theme.name }}</strong> {{ theme.symbols.join(', ') }}</span
              >
              <span class="number">{{ share(theme.share) }}</span>
            </div>
            <div class="track" aria-hidden="true"><span class="fill" [style.width.%]="theme.share"></span></div>
          </li>
        }
      </ul>
      <p class="note">Read from the sector, the ETF types and the name of each holding, not from what an ETF holds.</p>
    </section>
  `,
  styleUrl: './insight-card.scss',
})
export class ThemeCardComponent {
  readonly holdings = input.required<readonly ValuedHolding[]>();

  protected readonly share = formatShare;
  protected readonly themes = computed(() => groupHoldings(this.holdings(), themeOf));
  protected readonly technology = computed(() => technologyShare(this.themes()));
}
