import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FocusOnOpenDirective } from './focus-on-open.directive';

@Component({
  standalone: true,
  imports: [FocusOnOpenDirective],
  template: `<button id="before" type="button">Before</button>
    @if (open()) {
      <section id="popup" tabindex="-1" appFocusOnOpen>Popup</section>
    }`,
})
class HostComponent {
  readonly open = signal(false);
}

describe('FocusOnOpenDirective', () => {
  it('focuses the element when it appears', () => {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    expect(document.activeElement?.id).not.toBe('popup');
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    expect(document.activeElement?.id).toBe('popup');
    fixture.nativeElement.remove();
  });
});
