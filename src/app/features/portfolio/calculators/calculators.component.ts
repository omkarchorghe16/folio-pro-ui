import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { PreferencesService, marketOf } from '../../../core/preferences/preferences.service';
import { ChoiceToggleComponent } from '../../../shared/ui/choice-toggle.component';
import { MarketToggleComponent } from '../../../shared/ui/market-toggle.component';
import { formatMoney, parseDecimal } from '../../dashboard/dashboard-format';
import { growth, monthlyFor } from './growth-calculations';

type CalculatorId = 'monthly' | 'once' | 'target';
type FieldId = 'monthly' | 'stepUp' | 'once' | 'target' | 'saved' | 'rate' | 'years';

interface Field {
  id: FieldId;
  label: string;
  isMoney: boolean;
}

interface Calculator {
  id: CalculatorId;
  label: string;
  hint: string;
  fields: readonly FieldId[];
}

const CALCULATORS: readonly Calculator[] = [
  {
    id: 'monthly',
    label: 'Monthly investment (SIP)',
    hint: 'What the same amount every month can grow to.',
    fields: ['monthly', 'stepUp', 'rate', 'years'],
  },
  { id: 'once', label: 'One-time investment', hint: 'What one amount can grow to.', fields: ['once', 'rate', 'years'] },
  {
    id: 'target',
    label: 'Reach an amount',
    hint: 'How much you need to invest each month to get there.',
    fields: ['target', 'saved', 'rate', 'years'],
  },
];

const FIELDS: readonly Field[] = [
  { id: 'monthly', label: 'Each month', isMoney: true },
  { id: 'stepUp', label: 'More each year (%)', isMoney: false },
  { id: 'once', label: 'Amount', isMoney: true },
  { id: 'target', label: 'Amount to reach', isMoney: true },
  { id: 'saved', label: 'Already saved', isMoney: true },
  { id: 'rate', label: 'Return a year (%)', isMoney: false },
  { id: 'years', label: 'Years', isMoney: false },
];

/** Examples to start from, in amounts usual for the currency. */
const EXAMPLES: Record<WatchlistMarket, Record<FieldId, string>> = {
  US: { monthly: '500', stepUp: '0', once: '10000', target: '100000', saved: '0', rate: '8', years: '10' },
  India: { monthly: '10000', stepUp: '0', once: '100000', target: '5000000', saved: '0', rate: '12', years: '10' },
};

const MAX_INTEGER_DIGITS = 12;
const MAX_RATE = 50;
const MAX_YEARS = 50;

/** Three calculators for plans: nothing is saved, and the return is what the person assumes. */
@Component({
  selector: 'app-calculators',
  standalone: true,
  imports: [ChoiceToggleComponent, MarketToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calculators.component.html',
  styleUrl: './calculators.component.scss',
})
export class CalculatorsComponent {
  /** The countries the person may see; the currency can only be chosen when there are two. */
  readonly markets = input.required<readonly WatchlistMarket[]>();

  protected readonly calculators = CALCULATORS.map(({ id, label }) => ({ value: id, label }));
  private readonly preferred = marketOf(inject(PreferencesService).preferences(), 'India') as WatchlistMarket;
  protected readonly market = linkedSignal(() =>
    this.markets().includes(this.preferred) ? this.preferred : (this.markets()[0] ?? this.preferred),
  );
  protected readonly open = signal<Calculator>(CALCULATORS[0]);
  /** What is typed; another currency starts again from its own examples. */
  private readonly texts = linkedSignal(() => EXAMPLES[this.market()]);
  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly fields = computed(() =>
    this.open().fields.map((id) => {
      const field = FIELDS.find((candidate) => candidate.id === id)!;
      return { id, label: field.isMoney ? `${field.label} (${this.currency()})` : field.label, text: this.texts()[id] };
    }),
  );

  protected show(id: CalculatorId): void {
    this.open.set(CALCULATORS.find((calculator) => calculator.id === id)!);
  }

  protected readonly error = computed(() => {
    const { fields } = this.open();
    const values = fields.map((id) => this.valueOf(id));
    if (values.some((value) => value === null)) {
      return 'Use numbers from 0, with at most 2 decimals.';
    }
    const years = this.valueOf('years')!;
    if (!Number.isInteger(years) || years < 1 || years > MAX_YEARS) {
      return `Years must be a whole number from 1 to ${MAX_YEARS}.`;
    }
    if (this.valueOf('rate')! > MAX_RATE || (fields.includes('stepUp') && this.valueOf('stepUp')! > MAX_RATE)) {
      return `Use at most ${MAX_RATE}% a year.`;
    }
    return '';
  });

  private readonly monthlyNeeded = computed(() =>
    monthlyFor(this.valueOf('target') ?? 0, this.valueOf('saved') ?? 0, this.valueOf('rate') ?? 0, this.valueOf('years') ?? 1),
  );
  protected readonly years = computed(() => {
    if (this.error()) {
      return [];
    }
    const id = this.open().id;
    const ends = growth({
      once: id === 'monthly' ? 0 : this.valueOf(id === 'once' ? 'once' : 'saved')!,
      monthly: id === 'monthly' ? this.valueOf('monthly')! : id === 'target' ? this.monthlyNeeded() : 0,
      yearlyStepUp: id === 'monthly' ? this.valueOf('stepUp')! : 0,
      yearlyReturn: this.valueOf('rate')!,
      years: this.valueOf('years')!,
    });
    const most = ends.at(-1)!.value || 1;
    return ends.map((end) => ({
      ...end,
      gain: end.value - end.paidIn,
      paidWidth: (end.paidIn / most) * 100,
      gainWidth: ((end.value - end.paidIn) / most) * 100,
    }));
  });
  protected readonly results = computed(() => {
    const end = this.years().at(-1);
    if (!end) {
      return [];
    }
    const first =
      this.open().id === 'target'
        ? { label: 'Invest each month', value: Math.ceil(this.monthlyNeeded()) }
        : { label: `Worth after ${end.year} ${end.year === 1 ? 'year' : 'years'}`, value: end.value };
    return [first, { label: 'You pay in', value: end.paidIn }, { label: 'Growth', value: end.gain }];
  });

  protected money(value: number): string {
    return formatMoney(value, this.currency());
  }

  protected type(id: FieldId, event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.texts.update((texts) => ({ ...texts, [id]: text }));
  }

  private valueOf(id: FieldId): number | null {
    return parseDecimal(this.texts()[id], MAX_INTEGER_DIGITS, 2);
  }
}
