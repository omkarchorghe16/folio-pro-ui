import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PasswordFieldComponent } from './password-field.component';

@Component({
  standalone: true,
  imports: [PasswordFieldComponent],
  template: `<label
    >Password <app-password-field><input type="password" /></app-password-field
  ></label>`,
})
class HostComponent {}

describe('PasswordFieldComponent', () => {
  it('shows and hides the typed password with a button inside the field', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector('input')!;
    const eye = root.querySelector<HTMLButtonElement>('app-password-field button')!;
    expect(eye.getAttribute('aria-label')).toBe('Show password');
    expect(eye.getAttribute('aria-pressed')).toBe('false');
    expect(input.type).toBe('password');

    eye.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(eye.getAttribute('aria-label')).toBe('Hide password');
    expect(eye.getAttribute('aria-pressed')).toBe('true');

    eye.click();
    fixture.detectChanges();
    expect(input.type).toBe('password');
  });
});
