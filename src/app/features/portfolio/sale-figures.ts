import { Signal, computed, signal } from '@angular/core';

const AMOUNT_DECIMALS = 2;

/** What the person types: the units (or shares), or the money received. */
export type SaleMode = 'units' | 'amount' | 'all';

/**
 * The two figures of a sale popup, as texts: how much was sold and what was received. The person types one of them and the
 * other follows from the price, until it is typed over.
 */
export class SaleFigures {
  readonly mode = signal<SaleMode>('units');
  /** Null while the units follow from the amount and the price. */
  private readonly typedUnits = signal<string | null>('');
  /** Null while the amount follows from the units and the price. */
  private readonly typedAmount = signal<string | null>(null);

  readonly unitsText = computed(() => {
    if (this.mode() === 'all') {
      return this.rounded(this.available());
    }
    const amount = numberIn(this.typedAmount());
    const price = this.price();
    return this.typedUnits() ?? (amount && price ? this.rounded(amount / price) : '');
  });
  readonly amountText = computed(() => {
    const units = numberIn(this.unitsText());
    const price = this.price();
    return this.typedAmount() ?? (units && price ? plainText(units * price, AMOUNT_DECIMALS) : '');
  });
  /** The box beside the drop-down, and the other figure under it. */
  readonly mainText = computed(() => (this.mode() === 'amount' ? this.amountText() : this.unitsText()));
  readonly otherText = computed(() => (this.mode() === 'amount' ? this.unitsText() : this.amountText()));

  constructor(
    private readonly available: Signal<number>,
    private readonly price: Signal<number | null>,
    private readonly unitDecimals: number,
  ) {}

  /** A saved sale: both figures as they are. */
  fill(units: number, amount: number): void {
    this.typedUnits.set(plainText(units, this.unitDecimals));
    this.typedAmount.set(plainText(amount, AMOUNT_DECIMALS));
  }

  /** Both figures stay as they are, but from now on the other one of the two is worked out. */
  setMode(mode: SaleMode): void {
    const [units, amount] = [this.unitsText(), this.amountText()];
    if (mode === 'amount') {
      this.typedUnits.set(this.typedAmount()?.trim() ? units : null);
      this.typedAmount.set(amount);
    } else {
      if (this.typedUnits() === null) {
        this.typedAmount.set(null);
      }
      this.typedUnits.set(units);
    }
    this.mode.set(mode);
    this.refill();
  }

  setMain(text: string): void {
    if (this.mode() === 'amount') {
      this.typedAmount.set(text);
      this.typedUnits.set(null);
      return;
    }
    // Typing over "Everything" means some units.
    this.mode.set('units');
    this.typedUnits.set(text);
    this.refill();
  }

  setOther(text: string): void {
    this.other().set(text);
  }

  /** An emptied figure stays empty while the person types another one, and is worked out again for other units or another day. */
  refill(): void {
    this.other().update((typed) => typed?.trim() || null);
  }

  private other() {
    return this.mode() === 'amount' ? this.typedUnits : this.typedAmount;
  }

  private rounded(units: number): string {
    return plainText(units, this.unitDecimals);
  }
}

/** Without grouping or an exponent, so that it can be read again; empty for 0. */
function plainText(value: number, decimals: number): string {
  return value ? value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: decimals }) : '';
}

function numberIn(text: string | null): number | null {
  const value = Number((text ?? '').replace(/[$₹,\s]/g, ''));
  return value > 0 ? value : null;
}
