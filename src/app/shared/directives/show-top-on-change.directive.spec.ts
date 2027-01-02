import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ShowTopOnChangeDirective } from './show-top-on-change.directive';

@Component({
  standalone: true,
  imports: [ShowTopOnChangeDirective],
  template: '<div [appShowTopOnChange]="picked()"></div>',
})
class HostComponent {
  readonly picked = signal('first');
}

function setUp(top: number) {
  const fixture = TestBed.createComponent(HostComponent);
  const element: HTMLElement = fixture.nativeElement.querySelector('div');
  element.getBoundingClientRect = () => ({ top }) as DOMRect;
  element.scrollIntoView = vi.fn();
  fixture.detectChanges();
  return { fixture, element };
}

describe('ShowTopOnChangeDirective', () => {
  it('brings the top back when something else is picked after scrolling down, not when the page opens', () => {
    const { fixture, element } = setUp(-500);
    expect(element.scrollIntoView).not.toHaveBeenCalled();

    fixture.componentInstance.picked.set('second');
    fixture.detectChanges();

    // At once: a smooth scroll stops when the new content arrives.
    expect(element.scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'instant' });
  });

  it('leaves the page alone when the top is in view', () => {
    const { fixture, element } = setUp(100);

    fixture.componentInstance.picked.set('second');
    fixture.detectChanges();

    expect(element.scrollIntoView).not.toHaveBeenCalled();
  });
});
