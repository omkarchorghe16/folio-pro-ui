import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BackdropClickDirective } from './backdrop-click.directive';

@Component({
  standalone: true,
  imports: [BackdropClickDirective],
  template: `<div id="backdrop" (appBackdropClick)="closed.set(closed() + 1)"><a href="#site">Site</a></div>`,
})
class HostComponent {
  readonly closed = signal(0);
}

describe('BackdropClickDirective', () => {
  const click = (selector: string) => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    fixture.nativeElement.querySelector(selector).dispatchEvent(event);
    return { closed: fixture.componentInstance.closed(), event };
  };

  it('tells when the backdrop is clicked', () => {
    expect(click('#backdrop').closed).toBe(1);
  });

  it('leaves a link inside the popup alone', () => {
    const { closed, event } = click('a');
    expect(closed).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });
});
