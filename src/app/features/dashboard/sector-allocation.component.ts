import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { SectorAllocationCardComponent } from './sector-allocation-card.component';
import { SizeAllocationCardComponent } from './size-allocation-card.component';
import { SizePicks } from './size-picks';
import { AllocationBasis, HoldingsState } from './sector-allocation-calculations';

/** Stocks and ETFs by sector and by company size, US and India side by side in their own currencies. */
@Component({
  selector: 'app-sector-allocation',
  standalone: true,
  imports: [SectorAllocationCardComponent, SizeAllocationCardComponent],
  providers: [SizePicks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="sector-allocation-heading">
      <div class="heading">
        <div>
          <span class="eyebrow">US and India</span>
          <h2 id="sector-allocation-heading">Stocks &amp; ETFs portfolio by sector and company size</h2>
        </div>
        <div class="basis" role="group" aria-label="Amounts to show">
          <button type="button" class="secondary-button" [attr.aria-pressed]="basis() === 'invested'" (click)="basis.set('invested')">
            Invested
          </button>
          <button
            type="button"
            class="secondary-button"
            [attr.aria-pressed]="basis() === 'currentValue'"
            (click)="basis.set('currentValue')"
          >
            Current value
          </button>
        </div>
      </div>
      <div class="cards">
        @for (market of markets; track market) {
          <app-sector-allocation-card [market]="market" [state]="states()[market] ?? null" [basis]="basis()"></app-sector-allocation-card>
        }
        @for (market of markets; track market) {
          <app-size-allocation-card [market]="market" [state]="states()[market] ?? null" [basis]="basis()"></app-size-allocation-card>
        }
      </div>
    </section>
  `,
  styleUrl: './sector-allocation.component.scss',
})
export class SectorAllocationComponent {
  readonly states = input.required<Partial<Record<WatchlistMarket, HoldingsState>>>();

  readonly markets: WatchlistMarket[] = ['US', 'India'];
  readonly basis = signal<AllocationBasis>('invested');
}
