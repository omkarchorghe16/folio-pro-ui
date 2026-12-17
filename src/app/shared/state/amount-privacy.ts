import { Injectable, inject, signal } from '@angular/core';

const HIDDEN_TEXT = '••••';

/**
 * Whether a page's money amounts are hidden. Provided by the page, so every visit starts with the amounts visible.
 */
@Injectable()
export class AmountPrivacy {
  readonly hidden = signal(false);

  /** The text, or dots while amounts are hidden. A missing value stays "—". */
  mask(text: string): string {
    return this.hidden() && text !== '—' ? HIDDEN_TEXT : text;
  }
}

/** For components that are also used on pages without the hide button. */
export function injectAmountMask(): (text: string) => string {
  const privacy = inject(AmountPrivacy, { optional: true });
  return (text) => privacy ? privacy.mask(text) : text;
}
