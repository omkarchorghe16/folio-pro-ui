import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { toggled } from '../../../shared/utils/sets';
import { formatShare } from '../../dashboard/dashboard-format';
import { FundPair } from './fund-overlap';

const PAIRS_SHOWN = 8;
const COMPANIES_SHOWN = 10;
const COMPANIES_IN_SHORT = 3;
/** From here two funds count as mostly the same, as in the card Patterns to learn from. */
const MOSTLY_THE_SAME = 50;
const PARTLY_THE_SAME = 25;

/** How alike every two funds are: both names, the companies they share, and after a click how much of each fund they are. */
@Component({
  selector: 'app-fund-pairs-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card sector-card" [attr.aria-label]="'Overlap between ' + kind()">
      <h4>Overlap between {{ kind() }}</h4>
      <p class="note">How much of two {{ kind() }} is in the same companies. 100% would be the same portfolio.</p>
      @for (pair of shown(); track pair.key; let first = $first) {
        <details [open]="first">
          <summary>
            <span class="funds">
              <strong>{{ pair.first }}</strong>
              <span class="and">and</span>
              <strong>{{ pair.second }}</strong>
            </span>
            <span class="result">
              <strong>{{ share(pair.overlap) }}</strong>
              <small>{{ wordFor(pair) }}</small>
            </span>
            <span class="chevron" aria-hidden="true">›</span>
            <span class="bar" aria-hidden="true"><span [style.width.%]="pair.overlap"></span></span>
            <span class="short">{{ inShort(pair) }}</span>
          </summary>
          <div class="table-wrap" tabindex="0" role="region" [attr.aria-label]="'Companies in both ' + pair.first + ' and ' + pair.second">
            <table>
              <thead>
                <tr>
                  <th scope="col">Company</th>
                  <th scope="col" class="num">{{ pair.first }}</th>
                  <th scope="col" class="num">{{ pair.second }}</th>
                  <th scope="col" class="num">In both</th>
                </tr>
              </thead>
              <tbody>
                @for (company of companiesOf(pair); track company.name) {
                  <tr>
                    <td>{{ company.name }}</td>
                    <td class="num">{{ share(company.firstWeight) }}</td>
                    <td class="num">{{ share(company.secondWeight) }}</td>
                    <td class="num">
                      <strong>{{ share(company.common) }}</strong>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (pair.companies.length > companyLimit) {
            <button type="button" class="secondary-button more" [attr.aria-expanded]="openPairs().has(pair.key)" (click)="toggle(pair)">
              {{ openPairs().has(pair.key) ? 'Show fewer companies' : 'Show all ' + pair.companies.length + ' companies' }}
            </button>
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
  styleUrls: ['../../dashboard/sector-allocation-card.component.scss', './fund-card.scss', './fund-pairs-card.component.scss'],
})
export class FundPairsCardComponent {
  /** Most alike first. */
  readonly pairs = input.required<readonly FundPair[]>();
  readonly emptyText = input.required<string>();
  /** What the pairs are of, in a sentence. */
  readonly kind = input('funds');

  readonly pairLimit = PAIRS_SHOWN;
  readonly companyLimit = COMPANIES_SHOWN;
  readonly showAll = signal(false);
  readonly shown = computed(() => (this.showAll() ? this.pairs() : this.pairs().slice(0, PAIRS_SHOWN)));
  /** Pairs whose companies are all listed. */
  readonly openPairs = signal<ReadonlySet<string>>(new Set());
  readonly share = formatShare;

  toggle({ key }: FundPair): void {
    this.openPairs.update((keys) => toggled(keys, key));
  }

  companiesOf({ key, companies }: FundPair): FundPair['companies'] {
    return this.openPairs().has(key) ? companies : companies.slice(0, COMPANIES_SHOWN);
  }

  wordFor({ overlap }: FundPair): string {
    return overlap >= MOSTLY_THE_SAME ? 'mostly the same' : overlap >= PARTLY_THE_SAME ? 'partly the same' : 'mostly different';
  }

  /** "42 companies in both. Most: Sample Bank 8.0%, Sample Steel 5.0%". */
  inShort({ companies }: FundPair): string {
    const largest = companies.slice(0, COMPANIES_IN_SHORT).map(({ name, common }) => `${name} ${formatShare(common)}`);
    return `${companies.length} ${companies.length === 1 ? 'company' : 'companies'} in both. Most: ${largest.join(', ')}`;
  }
}
