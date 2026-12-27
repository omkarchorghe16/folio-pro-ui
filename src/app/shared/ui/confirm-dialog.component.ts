import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DialogComponent } from './dialog.component';

/**
 * Asks before something is deleted, in the app's own popup. The question goes inside; the page deletes on `confirmed` and removes
 * the popup on either output. Cancel comes first, so it has the focus and a stray Enter deletes nothing.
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
        <button type="button" class="research-button delete" (click)="confirmed.emit()">{{ action() }}</button>
      </footer>
    </app-dialog>
  `,
})
export class ConfirmDialogComponent {
  readonly heading = input.required<string>();
  readonly action = input('Delete');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
