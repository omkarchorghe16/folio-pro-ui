import { Directive, output } from '@angular/core';

/**
 * Tells when the backdrop itself is clicked, not something in the popup on it. Use this instead of a template condition such as
 * `target === currentTarget && close()`: that is `false` for a click inside the popup, and Angular then cancels the browser's own
 * action, so links in the popup do not open.
 */
@Directive({ selector: '[appBackdropClick]', standalone: true, host: { '(click)': 'onClick($event)' } })
export class BackdropClickDirective {
  readonly appBackdropClick = output<void>();

  protected onClick(event: Event): void {
    if (event.target === event.currentTarget) {
      this.appBackdropClick.emit();
    }
  }
}
