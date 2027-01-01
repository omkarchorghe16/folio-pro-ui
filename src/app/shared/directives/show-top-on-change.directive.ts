import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import { showTop } from '../utils/show-top';

/**
 * Brings the top of this element back into view when something else is picked for it: the list beside it stays on screen, so the next
 * pick is made from the middle of a long analysis.
 */
@Directive({ selector: '[appShowTopOnChange]', standalone: true })
export class ShowTopOnChangeDirective {
  /** What is shown; a new value is another pick. */
  readonly appShowTopOnChange = input.required<unknown>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    let isFirst = true;
    effect(() => {
      this.appShowTopOnChange();
      if (!isFirst) {
        showTop(host.nativeElement);
      }
      isFirst = false;
    });
  }
}
