import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';

/** One control with two sides, US and India: the chosen side is filled, and a click on the other one switches over. */
@Component({
  selector: 'app-market-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track" role="group" aria-label="Country">
      @for (option of markets; track option) {
        <button type="button" [attr.aria-pressed]="option === market()" (click)="chosen.emit(option)">{{ option }}</button>
      }
    </div>
  `,
  styleUrl: './market-toggle.component.scss',
})
export class MarketToggleComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly chosen = output<WatchlistMarket>();
  readonly markets: readonly WatchlistMarket[] = ['US', 'India'];
}
