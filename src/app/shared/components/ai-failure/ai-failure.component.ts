import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toFailureReasons } from '../../../core/ai/ai-failure-text';

/** Says in plain words that no AI service could write the analysis, what to do about it and why. */
@Component({
  selector: 'app-ai-failure',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (reasons().length) {
      <div class="research-error" role="alert">
        <strong>The AI analysis could not be written.</strong> Please try again in a little while.
        @if (hasSaved()) {
          The analysis shown is the saved one, unchanged.
        }
        <ul>
          @for (reason of reasons(); track reason) {
            <li>{{ reason }}</li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    ul {
      margin: 6px 0 0;
      padding-left: 18px;
    }
  `,
})
export class AiFailureComponent {
  readonly failures = input<readonly { message: string }[]>([]);
  readonly hasSaved = input(false);

  readonly reasons = computed(() => toFailureReasons(this.failures().map((failure) => failure.message)));
}
