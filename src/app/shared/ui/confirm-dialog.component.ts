import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { DialogComponent } from './dialog.component';

/** A question for the person, and what happens when they agree. */
export interface ConfirmQuestion {
  heading: string;
  text: string;
  /** The word on the button that agrees, such as Delete. */
  action: string;
  /** False for an action that destroys nothing; its button is then blue instead of red. */
  destructive?: boolean;
  onConfirm: () => void;
}

/** The question a page asks now; it replaces the browser's own confirm popup. Show it with `<app-confirm [state]="…" />`. */
export class ConfirmState {
  private readonly current = signal<ConfirmQuestion | null>(null);
  readonly question = this.current.asReadonly();

  ask(question: ConfirmQuestion): void {
    this.current.set(question);
  }

  cancel(): void {
    this.current.set(null);
  }

  confirm(): void {
    const question = this.current();
    this.current.set(null);
    question?.onConfirm();
  }
}

/**
 * Asks before something is deleted or lost, in the app's own popup. The question goes inside; the page acts on `confirmed` and
 * removes the popup on either output. Cancel comes first, so it has the focus and a stray Enter changes nothing.
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [DialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="heading()" (closed)="cancelled.emit()">
      <ng-content />
      <footer>
        <button type="button" class="research-button" (click)="cancelled.emit()">Cancel</button>
        <button
          type="button"
          class="research-button"
          [class.delete]="destructive()"
          [class.primary]="!destructive()"
          (click)="confirmed.emit()"
        >
          {{ action() }}
        </button>
      </footer>
    </app-dialog>
  `,
})
export class ConfirmDialogComponent {
  readonly heading = input.required<string>();
  readonly action = input('Delete');
  readonly destructive = input(true);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}

/** Shows the question of a ConfirmState, when there is one. Place it beside another popup, not inside it. */
@Component({
  selector: 'app-confirm',
  standalone: true,
  imports: [ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state().question(); as question) {
      <app-confirm-dialog
        [heading]="question.heading"
        [action]="question.action"
        [destructive]="question.destructive ?? true"
        (cancelled)="state().cancel()"
        (confirmed)="state().confirm()"
      >
        <p>{{ question.text }}</p>
      </app-confirm-dialog>
    }
  `,
})
export class ConfirmComponent {
  readonly state = input.required<ConfirmState>();
}
