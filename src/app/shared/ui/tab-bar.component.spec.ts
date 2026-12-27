import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TabBarComponent } from './tab-bar.component';

@Component({
  standalone: true,
  imports: [TabBarComponent],
  template: `<app-tab-bar [tabs]="tabs" [active]="active()" label="Views" panelId="panel" (opened)="active.set($event)"></app-tab-bar>`,
})
class HostComponent {
  readonly tabs = ['one', 'two', 'three'].map((id) => ({ id, label: id }));
  readonly active = signal('one');
}

describe('TabBarComponent', () => {
  function setUp() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    const press = (index: number, key: string) => {
      buttons[index].dispatchEvent(new KeyboardEvent('keydown', { key }));
      fixture.detectChanges();
      return fixture.componentInstance.active();
    };
    return { fixture, buttons, press };
  }

  it('opens a tab with a click and marks only that one', () => {
    const { fixture, buttons } = setUp();
    buttons[1].click();
    fixture.detectChanges();

    expect(buttons.map((button) => button.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    expect(buttons.map((button) => button.tabIndex)).toEqual([-1, 0, -1]);
  });

  it('moves with the arrow keys, Home and End, and goes round at the ends', () => {
    const { press } = setUp();

    expect(press(0, 'ArrowLeft')).toBe('three');
    expect(press(2, 'ArrowRight')).toBe('one');
    expect(press(0, 'End')).toBe('three');
    expect(press(2, 'Home')).toBe('one');
    expect(press(0, 'a')).toBe('one');
  });
});
