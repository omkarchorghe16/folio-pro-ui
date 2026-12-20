import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A failure message for the person: red text announced to screen readers. Renders nothing when the message is empty. */
@Component({
  selector: 'app-error-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (message()) {
    <p class="error-banner" role="alert">{{ message() }}</p>
  }`,
  styles: `
    .error-banner {
      margin: 0 0 var(--space-3);
      color: var(--color-negative);
      font-size: var(--text-sm);
    }
  `,
})
export class ErrorBannerComponent {
  readonly message = input<string | null | undefined>('');
}
