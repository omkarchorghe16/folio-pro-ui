import { AfterViewInit, Directive, ElementRef, inject } from '@angular/core';

/**
 * Puts the keyboard focus on the element when it appears, for a popup that opens on a click (so Escape and Tab work at once).
 * It replaces the `autofocus` attribute, which accessibility rules advise against.
 */
@Directive({ selector: '[appFocusOnOpen]', standalone: true })
export class FocusOnOpenDirective implements AfterViewInit {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterViewInit(): void {
    this.element.nativeElement.focus();
  }
}
