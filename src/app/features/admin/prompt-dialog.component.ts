import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { PromptDetail, PromptSummary } from '../../core/admin/prompt.models';
import { PromptService } from '../../core/admin/prompt.service';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Matches the backend's limit on a saved prompt. */
const MAX_CHARACTERS = 100_000;

/** Popup that shows the prompt in use and saves or deletes it. */
@Component({
  selector: 'app-prompt-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent, AppDatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="summary().title" [dismissible]="!busy()" (closed)="requestClose()" size="wide">
      <p>{{ summary().description }}</p>
      @if (prompt(); as current) {
        <p class="research-note">
          @if (current.saved) {
            Saved in the database on {{ current.updatedAt | appDate: 'dateTime' }}.
          } @else {
            Not saved yet: this is the text of the prompt file.
          }
          @switch (current.fileStatus) {
            @case ('IN_SYNC') {
              The file {{ current.fileName }} holds the same text.
            }
            @case ('DIFFERENT') {
              The file {{ current.fileName }} differs; analyses use the text below. Save to write it to the file.
            }
            @default {
              No prompt file can be written here, so changes are kept in the database only.
            }
          }
        </p>
        <form (submit)="save($event)" novalidate>
          <label for="prompt-content">Prompt</label>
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
  readonly error = signal('');
  private readonly edited = computed(() => this.prompt() !== null && this.content().trim() !== this.prompt()!.content);

  private readonly promptService = inject(PromptService);

  ngOnInit(): void {
    this.promptService.getPrompt(this.summary().key).subscribe({
      next: (prompt) => this.show(prompt),
      error: () => this.error.set('The prompt could not be loaded. Check that folio-market-feed-svc (port 8082) is running.'),
    });
  }

  edit(event: Event): void {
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
    if (
      this.busy() ||
      !window.confirm('Delete the saved prompt? Analyses go back to the prompt file, restored to its text from before the first save.')
    ) {
      return;
    }
    this.start();
    this.promptService.deletePrompt(this.summary().key).subscribe({
      next: (prompt) => this.finish(prompt, 'Deleted. The text above is now in use.'),
      error: () => this.fail('The saved prompt could not be deleted.'),
    });
  }

  requestClose(): void {
    if (!this.busy() && (!this.edited() || window.confirm('Close without saving your changes?'))) {
      this.closed.emit();
    }
  }

  private show(prompt: PromptDetail): void {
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
