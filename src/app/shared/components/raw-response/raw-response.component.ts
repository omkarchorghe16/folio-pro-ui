import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { AiProvidersService, RawAnswer, RawAnswerKind } from '../../../core/ai/ai-providers.service';
import { AuthService } from '../../../core/auth/auth.service';
import { AI_PROVIDER_NAMES, AiProvider } from '../../../core/sectors/sector-research.models';
import { DialogComponent } from '../../ui/dialog.component';

/**
 * An admin's "Raw response" button beside a saved analysis: shows what Gemini, Groq or Claude really returned, so it can be
 * compared with the page. Nobody else sees the button, and the backend refuses them too. The host adds no box, so the button
 * sits in the parent's row.
 */
@Component({
  selector: 'app-raw-response',
  standalone: true,
  imports: [DialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './raw-response.component.scss',
  template: `
    @if (auth.isAdmin() && generatedAt()) {
      <button type="button" class="research-button" (click)="show()">Raw response</button>
      @if (isOpen()) {
        <!-- Keys stay in the dialog, so Escape closes only it and not a popup the analysis is in. -->
        <!-- eslint-disable-next-line @angular-eslint/template/interactive-supports-focus -- Only stops keys bubbling out. -->
        <div (keydown)="$event.stopPropagation()">
          <app-dialog [heading]="'Raw response from ' + names[provider()]" size="wide" (closed)="isOpen.set(false)">
            @if (error()) {
              <p class="research-error" role="alert">{{ error() }}</p>
            } @else if (answer(); as raw) {
              <p class="research-note">
                The text exactly as the AI returned it, before this app read it. News headlines on the page come from a news source, not
                from the AI.
              </p>
              <label class="toggle">
                <input type="checkbox" [checked]="isIndented()" (change)="isIndented.set(!isIndented())" />
                Indent for reading
              </label>
              @for (part of raw.parts; track part.part) {
                <h3>{{ raw.parts.length > 1 ? part.part + ' · ' : '' }}{{ part.model }}</h3>
                <pre tabindex="0">{{ isIndented() ? indented(part.text) : part.text }}</pre>
              }
            } @else {
              <p role="status">Loading the raw response…</p>
            }
            <footer>
              <button type="button" class="research-button" (click)="isOpen.set(false)">Close</button>
            </footer>
          </app-dialog>
        </div>
      }
    }
  `,
})
export class RawResponseComponent {
  readonly kind = input.required<RawAnswerKind>();
  readonly provider = input.required<AiProvider>();
  /** When the shown analysis was written; none while it is still being written, and then there is no button. */
  readonly generatedAt = input.required<string | null | undefined>();

  protected readonly auth = inject(AuthService);
  private readonly service = inject(AiProvidersService);
  protected readonly names = AI_PROVIDER_NAMES;

  protected readonly isOpen = signal(false);
  protected readonly isIndented = signal(true);
  protected readonly answer = signal<RawAnswer | null>(null);
  protected readonly error = signal('');

  protected show(): void {
    this.answer.set(null);
    this.error.set('');
    this.isOpen.set(true);
    this.service.getRawAnswer(this.kind(), this.provider(), this.generatedAt()!).subscribe({
      next: (answer) => this.answer.set(answer),
      error: (response: HttpErrorResponse) => this.error.set(response.error?.message || 'The raw response could not be loaded. Try again.'),
    });
  }

  /** The same JSON on several lines; text that is not JSON is shown as it is. */
  protected indented(text: string): string {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }
}
