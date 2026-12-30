import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatShare } from '../../dashboard/dashboard-format';
import { FundPair } from './fund-overlap';

const PAIRS_SHOWN = 8;
const COMPANIES_SHOWN = 10;

/** How alike every two funds are. A line opens to the companies both hold. */
@Component({
  selector: 'app-fund-pairs-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card sector-card" aria-label="Overlap between funds">
      <h4>Overlap between funds</h4>
      <p class="note">How much of two funds is in the same companies. 100% would be the same portfolio.</p>
      @for (pair of shown(); track pair.key) {
        <details>
          <summary>
            <span class="sector-name"
              >{{ pair.first }}<small>and {{ pair.second }}</small></span
            >
            <span class="bar" aria-hidden="true"><span [style.width.%]="pair.overlap"></span></span>
            <span class="amount">{{ pair.companies.length }} in both</span>
            <strong class="share">{{ share(pair.overlap) }}</strong>
            <span class="chevron" aria-hidden="true">›</span>
          </summary>
          <ul>
            @for (company of pair.companies.slice(0, companyLimit); track company.name) {
              <li>
                <span>{{ company.name }}</span>
                <span class="amount">{{ share(company.firstWeight) }}<span class="visually-hidden"> of the first fund</span></span
                ><span class="share">{{ share(company.secondWeight) }}<span class="visually-hidden"> of the second fund</span></span>
              </li>
            }
          </ul>
          @if (pair.companies.length > companyLimit) {
            <p class="note">The {{ companyLimit }} largest of {{ pair.companies.length }}.</p>
          }
        </details>
      } @empty {
        <p class="note">{{ emptyText() }}</p>
      }
      @if (pairs().length > pairLimit) {
        <button type="button" class="secondary-button more" [attr.aria-expanded]="showAll()" (click)="showAll.set(!showAll())">
          {{ showAll() ? 'Show fewer' : 'Show all ' + pairs().length }}
        </button>
      }
    </section>
  `,
  styleUrls: ['../../dashboard/sector-allocation-card.component.scss', './fund-card.scss'],
})
export class FundPairsCardComponent {
  /** Most alike first. */
  readonly pairs = input.required<readonly FundPair[]>();
  readonly emptyText = input.required<string>();

  readonly pairLimit = PAIRS_SHOWN;
  readonly companyLimit = COMPANIES_SHOWN;
  readonly showAll = signal(false);
  readonly shown = computed(() => (this.showAll() ? this.pairs() : this.pairs().slice(0, PAIRS_SHOWN)));
  readonly share = formatShare;
}
