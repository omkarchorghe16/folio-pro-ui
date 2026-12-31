import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DialogComponent } from '../../../shared/ui/dialog.component';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { formatMoney } from '../../dashboard/dashboard-format';
import { MfEntry, entryLabel, localDay } from '../../mutual-funds/mf-entry';
import { FundPosition } from './fund-calculations';

/** Asks which investment to edit, for a fund bought more than once. */
@Component({
  selector: 'app-fund-entries-dialog',
  standalone: true,
  imports: [DialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog heading="Which investment?" (closed)="closed.emit()">
      <p>{{ position().name }}</p>
      <ul>
        @for (entry of position().entries; track entry.purchase.id) {
          <li>
            <span>{{ labelOf(entry) }}</span>
            <button type="button" class="edit-button" [attr.aria-label]="'Edit ' + labelOf(entry)" (click)="edited.emit(entry)">
              Edit
            </button>
            <button type="button" class="secondary-button" [attr.aria-label]="'Remove ' + labelOf(entry)" (click)="removed.emit(entry)">
              Remove
            </button>
          </li>
        }
      </ul>
      <footer>
        <button type="button" class="research-button" (click)="closed.emit()">Cancel</button>
      </footer>
    </app-dialog>
  `,
  styles: `
    ul {
      margin: var(--space-3) 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-2) 0;
      border-top: 1px solid var(--color-border);
    }
    li span {
      flex: 1;
      min-width: 0;
    }
  `,
})
export class FundEntriesDialogComponent {
  readonly position = input.required<FundPosition>();
  readonly closed = output<void>();
  readonly edited = output<MfEntry>();
  readonly removed = output<MfEntry>();

  private readonly today = localDay();
  private readonly mask = injectAmountMask();

  protected labelOf({ purchase }: MfEntry): string {
    return entryLabel(purchase, this.today, (amount) => this.mask(formatMoney(amount, 'INR')));
  }
}
