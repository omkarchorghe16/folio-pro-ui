import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MfAmc, MfFundRow } from '../../core/models/mutual-fund.models';
import { researchErrorMessage } from '../../core/services/sector-research.service';
import { MutualFundService } from '../../core/services/mutual-fund.service';
import { crore, percent, trend } from './mf-view';

/** What the page shows before a category or fund is picked: favorite funds, the largest funds and fund houses. */
@Component({
  selector: 'app-mf-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (favoriteFunds().length) {
      <section class="card research-card" aria-labelledby="mf-favorites-title">
        <h3 id="mf-favorites-title">Your favorite funds</h3>
        <ul class="ipo-ai-list">
          @for (fund of favoriteFunds(); track fund.schemeCode) {
            <li><div class="head"><button type="button" class="link-button" (click)="fundOpened.emit(fund.schemeCode)">{{ fund.name }}</button>
              <span class="tile-note">{{ percent(fund.return3y) }} 3Y · {{ crore(fund.aumCrore) }}</span></div>
              <div class="note">{{ fund.amcName }} · {{ fund.categoryName }}</div></li>
          }
        </ul>
      </section>
    }
    <div class="ipo-cards">
      <section class="card research-card" aria-labelledby="mf-top-funds-title">
        <h3 id="mf-top-funds-title">Top funds by size</h3>
        @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
        <div class="table-wrap">
          <table>
            <thead><tr><th scope="col">Fund</th><th scope="col" class="num">Fund size</th><th scope="col" class="num">3Y</th></tr></thead>
            <tbody>
              @for (fund of topFunds(); track fund.schemeCode) {
                <tr><td><button type="button" class="link-button" (click)="fundOpened.emit(fund.schemeCode)">{{ fund.name }}</button>
                  <small class="tile-note mf-sub">{{ fund.categoryName }}</small></td>
                  <td class="num">{{ crore(fund.aumCrore) }}</td>
                  <td class="num" [attr.data-trend]="trend(fund.return3y)">{{ percent(fund.return3y) }}</td></tr>
              } @empty { <tr><td colspan="3" class="research-note">{{ loading() ? 'Loading…' : 'No funds saved yet.' }}</td></tr> }
            </tbody>
          </table>
        </div>
      </section>
      <section class="card research-card" aria-labelledby="mf-top-amcs-title">
        <h3 id="mf-top-amcs-title">Top fund houses</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th scope="col">Fund house</th><th scope="col" class="num">Assets managed</th><th scope="col" class="num">Funds</th></tr></thead>
            <tbody>
              @for (amc of topAmcs(); track amc.code) {
                <tr><td><button type="button" class="link-button" (click)="amcOpened.emit(amc)">{{ amc.name }}</button></td>
                  <td class="num">{{ crore(amc.aumCrore) }}</td><td class="num">{{ amc.fundCount }}</td></tr>
              } @empty { <tr><td colspan="3" class="research-note">{{ loading() ? 'Loading…' : 'No fund houses saved yet.' }}</td></tr> }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class MfLandingComponent {
  readonly favoriteFunds = input<MfFundRow[]>([]);
  /** The fund houses, largest first; the first ten are shown. */
  readonly amcs = input<MfAmc[]>([]);
  readonly fundOpened = output<string>();
  readonly amcOpened = output<MfAmc>();

  readonly topFunds = signal<MfFundRow[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly crore = crore;
  readonly percent = percent;
  readonly trend = trend;

  constructor() {
    inject(MutualFundService).getTopFunds(10).pipe(takeUntilDestroyed()).subscribe({
      next: (funds) => {
        this.loading.set(false);
        this.topFunds.set(funds);
      },
      error: (failure: unknown) => {
        this.loading.set(false);
        this.error.set(researchErrorMessage(failure, 'The top funds could not be loaded.'));
      },
    });
  }

  topAmcs(): MfAmc[] {
    return this.amcs().slice(0, 10);
  }
}
