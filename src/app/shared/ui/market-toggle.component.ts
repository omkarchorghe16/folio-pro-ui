import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ChoiceToggleComponent } from './choice-toggle.component';

/** Some services spell India in capitals. */
type Market = 'US' | 'India' | 'INDIA';

/** One control with two sides, US and India. A page whose service says INDIA, or that hides a country, passes its own `markets`. */
@Component({
  selector: 'app-market-toggle',
  standalone: true,
  imports: [ChoiceToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-choice-toggle [options]="options()" [value]="market()" [label]="label()" [disabled]="disabled()" (chosen)="chosen.emit($event)" />
  `,
})
export class MarketToggleComponent<M extends Market> {
  readonly market = input.required<M>();
  readonly markets = input<readonly M[]>(['US', 'India'] as M[]);
  readonly label = input('Country');
  readonly disabled = input(false);
  readonly chosen = output<M>();

  protected readonly options = computed(() => this.markets().map((value) => ({ value, label: value === 'US' ? 'US' : 'India' })));
}
