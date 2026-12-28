import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { PromptDetail, PromptSummary } from '../../core/admin/prompt.models';
import { PromptService } from '../../core/admin/prompt.service';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { ConfirmComponent, ConfirmState } from '../../shared/ui/confirm-dialog.component';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Matches the backend's limit on a saved prompt. */
const MAX_CHARACTERS = 100_000;

/** Popup that shows the prompt in use and saves or deletes it. */
@Component({
  selector: 'app-prompt-dialog',
  standalone: true,
  imports: [ConfirmComponent, DialogComponent, ErrorBannerComponent, AppDatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="summary().title" [dismissible]="!busy()" (closed)="requestClose()" size="wide">
      <p>{{ summary().description }}</p>
      @if (prompt(); as current) {
        <p class="research-note">
          @if (current.saved) {
            Saved in the database on {{ current.updatedAt | appDate: 'dateTime' }}. The database is the one reference: analyses use this
            text.
          } @else {
            Not saved yet: this is the built-in default. Save to keep your own version in the database; Delete returns to the default.
          }
        </p>
        <form (submit)="save($event)" novalidate>
          <div class="prompt-head">
            <label for="prompt-content">Prompt</label>
            <span class="research-note" role="status">{{ copied() ? 'Copied' : '' }}</span>
            <button type="button" class="research-button icon-only" aria-label="Copy the prompt" title="Copy the prompt" (click)="copy()">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 9h11v12H9zM5 15H4V3h11v2" />
              </svg>
            </button>
          </div>
          <textarea
            id="prompt-content"
            spellcheck="false"
            aria-describedby="prompt-help"
            [attr.maxlength]="maxCharacters"
            [value]="content()"
            (input)="edit($event)"
            [readOnly]="busy()"
          ></textarea>
          <p id="prompt-help" class="research-note">
            {{ content().length | number }} characters. Placeholders filled in for each analysis:
            <code>{{ current.placeholders.join(' ') }}</code>
          </p>
          @if (content().length > current.groqCharacterLimit) {
            <p class="research-note">
              Over {{ current.groqCharacterLimit | number }} characters Groq gets only the fixed rules; Gemini gets the whole prompt.
            </p>
          }
          @if (message()) {
            <p class="research-note" role="status">{{ message() }}</p>
          }
          <app-error-banner [message]="error()" />
          <footer>
            @if (current.saved) {
              <button type="button" class="research-button delete" (click)="remove()" [disabled]="busy()">Delete saved prompt</button>
            }
            <button type="button" class="research-button" (click)="requestClose()">Close</button>
            <button type="submit" class="research-button primary" [disabled]="busy()">{{ busy() ? 'Working…' : 'Save' }}</button>
          </footer>
        </form>
      } @else {
        @if (error()) {
          <app-error-banner [message]="error()" />
        } @else {
          <p role="status">Loading the prompt…</p>
        }
        <footer><button type="button" class="research-button" (click)="requestClose()">Close</button></footer>
      }
    </app-dialog>
    <app-confirm [state]="confirmation" />
  `,
  styles: [
    `
      textarea {
        width: 100%;
        height: 50vh;
        margin-top: 6px;
        padding: 12px;
        resize: vertical;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface-raised);
        color: var(--color-text);
        font:
          0.78rem/1.5 ui-monospace,
          monospace;
      }
      .prompt-head {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .prompt-head label {
        margin-right: auto;
      }
      .prompt-head .research-note {
        margin: 0;
      }
      .prompt-head svg {
        width: 17px;
        height: 17px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
      }
      code {
        overflow-wrap: anywhere;
        color: var(--color-text);
      }
      footer {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
      }
      .delete {
        margin-right: auto;
        color: var(--color-negative);
      }
    `,
  ],
})
export class PromptDialogComponent implements OnInit {
  readonly summary = input.required<PromptSummary>();
  readonly closed = output<void>();
  /** A prompt was saved or deleted. */
  readonly changed = output<void>();

  readonly maxCharacters = MAX_CHARACTERS;
  readonly prompt = signal<PromptDetail | null>(null);
  readonly content = signal('');
  readonly busy = signal(false);
  readonly message = signal('');
  /** The text on screen is the text last copied. */
  readonly copied = signal(false);
  readonly error = signal('');
  protected readonly confirmation = new ConfirmState();
  private readonly edited = computed(() => this.prompt() !== null && this.content().trim() !== this.prompt()!.content);

  private readonly promptService = inject(PromptService);

  ngOnInit(): void {
    this.promptService.getPrompt(this.summary().key).subscribe({
      next: (prompt) => this.show(prompt),
      error: () => this.error.set('The prompt could not be loaded. Check that folio-market-feed-svc (port 8082) is running.'),
    });
  }

  /** Copies the whole text as it stands in the box, with edits not saved yet. */
  copy(): void {
    const failed = () => {
      this.copied.set(false);
      this.error.set('Could not copy the prompt. Select the text and copy it by hand.');
    };
    this.error.set('');
    if (!navigator.clipboard) {
      failed();
      return;
    }
    const text = this.content();
    navigator.clipboard.writeText(text).then(() => this.copied.set(text === this.content()), failed);
  }

  edit(event: Event): void {
    this.copied.set(false);
    this.content.set((event.target as HTMLTextAreaElement).value);
    this.message.set('');
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    if (!this.content().trim()) {
      this.error.set('The prompt cannot be empty. Write the prompt, or use Delete saved prompt to go back to the built-in one.');
      return;
    }
    this.start();
    this.promptService.savePrompt(this.summary().key, this.content()).subscribe({
      next: () => {
        this.busy.set(false);
        this.changed.emit();
        this.closed.emit();
      },
      error: () => this.fail('The prompt could not be saved.'),
    });
  }

  remove(): void {
    if (!this.busy()) {
      this.confirmation.ask({
        heading: 'Delete the saved prompt?',
        text: 'Analyses go back to the built-in default prompt.',
        action: 'Delete',
        onConfirm: () => this.deleteSaved(),
      });
    }
  }

  private deleteSaved(): void {
    this.start();
    this.promptService.deletePrompt(this.summary().key).subscribe({
      next: (prompt) => this.finish(prompt, 'Deleted. The text above is now in use.'),
      error: () => this.fail('The saved prompt could not be deleted.'),
    });
  }

  requestClose(): void {
    if (this.busy()) {
      return;
    }
    if (!this.edited()) {
      this.closed.emit();
      return;
    }
    this.confirmation.ask({
      heading: 'Discard your changes?',
      text: 'The prompt has changes that are not saved.',
      action: 'Discard',
      onConfirm: () => this.closed.emit(),
    });
  }

  private show(prompt: PromptDetail): void {
    this.copied.set(false);
    this.prompt.set(prompt);
    this.content.set(prompt.content);
  }

  private start(): void {
    this.busy.set(true);
    this.message.set('');
    this.error.set('');
  }

  private finish(prompt: PromptDetail, message: string): void {
    this.busy.set(false);
    this.show(prompt);
    this.message.set(message);
    this.changed.emit();
  }

  private fail(message: string): void {
    this.busy.set(false);
    this.error.set(message);
  }
}
