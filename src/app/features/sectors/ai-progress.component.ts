import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Shows that the app is waiting: for the saved analysis to load, for the request to reach the backend, or for a
 * provider (Gemini or Groq) to write. A spinner and a moving bar, with the text for screen readers and users.
 */
@Component({
  selector: 'app-ai-progress',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ai-progress" role="status" aria-live="polite">
      <span class="ai-spinner" aria-hidden="true"></span>
      <div class="ai-text">
        <strong>{{ title() }}</strong>
        @if (hint()) {
          <span class="ai-hint">{{ hint() }}</span>
        }
        <span class="ai-bar" aria-hidden="true"></span>
      </div>
    </div>
  `,
  styleUrl: './ai-progress.component.scss',
})
export class AiProgressComponent {
  readonly title = input.required<string>();
  readonly hint = input('');
}
