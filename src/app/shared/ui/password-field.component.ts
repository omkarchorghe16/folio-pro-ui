import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';

/**
 * Wraps one password input and puts a show / hide eye button inside the field, on its right edge. The input stays in the page's
 * own template (so its form control, template reference, id and label work as before); this only switches its type.
 *
 *     <app-password-field><input type="password" ... /></app-password-field>
 */
@Component({
  selector: 'app-password-field',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-content />
    <button
      type="button"
      class="eye"
      [attr.aria-label]="shown() ? 'Hide password' : 'Show password'"
      [attr.aria-pressed]="shown()"
      [title]="shown() ? 'Hide password' : 'Show password'"
      (click)="toggle()"
    >
      @if (shown()) {
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.2 9.5 7a11.8 11.8 0 0 1-2.6 3.9M6.6 6.6C4.3 8.1 2.9 10.4 2.5 12c1 2.8 4.5 7 9.5 7 1.5 0 2.9-.4 4.1-1"
          />
        </svg>
      } @else {
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M2.5 12C3.5 9.2 7 5 12 5s8.5 4.2 9.5 7c-1 2.8-4.5 7-9.5 7s-8.5-4.2-9.5-7z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      }
    </button>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
    }
    .eye {
      position: absolute;
      top: 50%;
      right: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      margin: 0;
      padding: 0;
      transform: translateY(-50%);
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-text-muted);
      cursor: pointer;
    }
    .eye:hover {
      color: var(--color-text-strong);
    }
    .eye:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 1px;
    }
  `,
})
export class PasswordFieldComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly shown = signal(false);

  toggle(): void {
    const next = !this.shown();
    this.shown.set(next);
    const input = this.host.nativeElement.querySelector('input');
    if (input) {
      input.type = next ? 'text' : 'password';
    }
  }
}
