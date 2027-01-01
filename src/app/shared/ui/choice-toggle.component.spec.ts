import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChoiceToggleComponent } from './choice-toggle.component';
import { MarketToggleComponent } from './market-toggle.component';

@Component({
  selector: 'app-toggle-host',
  standalone: true,
  imports: [ChoiceToggleComponent, MarketToggleComponent],
  template: `
    <app-choice-toggle label="Theme" [options]="themes" [value]="theme()" [disabled]="disabled()" (chosen)="theme.set($event)" />
    <app-market-toggle [market]="market()" (chosen)="market.set($event)" />
  `,
})
class HostComponent {
  readonly themes = [
    { value: 'DARK', label: 'Dark' },
    { value: 'LIGHT', label: 'Light' },
  ];
  readonly theme = signal('DARK');
  readonly market = signal<'US' | 'India'>('US');
  readonly disabled = signal(false);
}

describe('ChoiceToggleComponent and MarketToggleComponent', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<HostComponent>>;
  const group = (label: string) => (fixture.nativeElement as HTMLElement).querySelector(`[role="group"][aria-label="${label}"]`)!;
  const pressed = (label: string) => group(label).querySelector('[aria-pressed="true"]')!.textContent!.trim();
  const choose = (label: string, text: string) => {
    [...group(label).querySelectorAll('button')].find((button) => button.textContent!.includes(text))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('marks the chosen side and switches over on a click', () => {
    expect(pressed('Theme')).toBe('Dark');
    choose('Theme', 'Light');
    expect(pressed('Theme')).toBe('Light');
  });

  it('switches between the two countries', () => {
    expect(pressed('Country')).toContain('US');
    choose('Country', 'India');
    expect(fixture.componentInstance.market()).toBe('India');
  });

  it('cannot be changed while it is disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    choose('Theme', 'Light');
    expect(pressed('Theme')).toBe('Dark');
  });
});
