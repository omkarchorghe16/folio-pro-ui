import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AmountPrivacy } from '../../state/amount-privacy';

/** The eye button that hides and shows the page's amounts. */
@Component({
  selector: 'app-privacy-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="secondary-button icon-only"
      aria-label="Hide amounts"
      [attr.aria-pressed]="privacy.hidden()"
      [title]="privacy.hidden() ? 'Show amounts' : 'Hide amounts'"
      (click)="privacy.hidden.set(!privacy.hidden())"
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
        @if (privacy.hidden()) {
          <path d="M4 4l16 16" />
        }
      </svg>
    </button>
  `,
})
export class PrivacyToggleComponent {
  readonly privacy = inject(AmountPrivacy);
}
