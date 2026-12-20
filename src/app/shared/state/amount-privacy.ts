import { Injectable, inject, signal } from '@angular/core';
import { PreferencesService } from '../../core/preferences/preferences.service';

const HIDDEN_TEXT = '••••';

/**
 * Whether a page's money amounts are hidden. Provided by the page, so every visit starts as the person's Settings say (amounts visible unless they chose to hide them).
 */
@Injectable()
export class AmountPrivacy {
  readonly hidden = signal(inject(PreferencesService).preferences().hideAmounts);

  /** The text, or dots while amounts are hidden. A missing value stays "—". */
  mask(text: string): string {
    return this.hidden() && text !== '—' ? HIDDEN_TEXT : text;
  }
}

/** For components that are also used on pages without the hide button. */
export function injectAmountMask(): (text: string) => string {
  const privacy = inject(AmountPrivacy, { optional: true });
  return (text) => (privacy ? privacy.mask(text) : text);
}
