import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { ConfirmComponent, ConfirmState } from '../../shared/ui/confirm-dialog.component';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { PortfolioEntriesSummary } from '../../core/portfolio/portfolio-entries.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { PortfolioEntriesService } from '../../core/portfolio/portfolio-entries.service';
import { injectAmountMask } from '../../shared/state/amount-privacy';
import { AssetBreakdownTableComponent, DeleteTarget, SourceChange } from './asset-breakdown-table.component';
import { ValueSources } from './portfolio-valuation';
import { currentMonth, formatMoney, formatSignedMoney, gainClass } from './dashboard-format';
import { currentUserId } from '../../core/auth/current-user';

/** Breakdown of one country's asset types and sub asset types, with edit and delete for each. */
@Component({
  selector: 'app-portfolio-view-dialog',
  standalone: true,
  imports: [ConfirmComponent, DialogComponent, ErrorBannerComponent, AssetBreakdownTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="summary().country + ' portfolio breakdown'" size="wide" [dismissible]="!deleting()" (closed)="closed.emit()">
      <p class="dialog-note">All amounts in {{ summary().currency }}.</p>
      <app-asset-breakdown-table
        [market]="summary().country"
        [assets]="summary().assets"
        [showShare]="true"
        [editable]="true"
        [deletable]="true"
        [deleting]="deleting()"
        (edit)="edit.emit($event)"
        (remove)="remove($event)"
        [sources]="sources()"
        (sourceChange)="sourceChange.emit($event)"
        [totalValue]="summary().totals?.currentValue ?? null"
        [label]="summary().country + ' portfolio breakdown table'"
      ></app-asset-breakdown-table>
      @if (!summary().assets.length) {
        <p class="dialog-note">No entries yet.</p>
      }
      <p class="dialog-note" role="status">{{ notice() }}</p>
      @if (error()) {
        <app-error-banner [message]="error()" />
      }
      @if (summary().totals; as totals) {
        <p class="dialog-totals">
          Invested <strong>{{ money(totals.investedAmount) }}</strong> · Value <strong>{{ money(totals.currentValue) }}</strong> · Profit
          <strong [class]="gain(totals.profit)">{{ signedMoney(totals.profit) }}</strong>
        </p>
      }
      <footer class="dialog-actions">
        <button type="button" class="secondary-button" [disabled]="deleting()" (click)="closed.emit()">Close</button>
      </footer>
    </app-dialog>
    <app-confirm [state]="confirmation" />
  `,
})
export class PortfolioViewDialogComponent {
  readonly summary = input.required<PortfolioEntriesSummary>();
  readonly sources = input<ValueSources>({});
  readonly closed = output<void>();
  readonly sourceChange = output<SourceChange>();
  /** Emits the code of the asset type or sub asset type to edit. */
  readonly edit = output<string>();
  /** Emits after a delete, so that the summary is loaded again. */
  readonly changed = output<void>();

  readonly deleting = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  readonly gain = gainClass;

  protected readonly confirmation = new ConfirmState();
  private readonly mask = injectAmountMask();
  private readonly portfolioEntriesService = inject(PortfolioEntriesService);

  remove(target: DeleteTarget): void {
    if (!this.deleting()) {
      this.confirmation.ask({
        heading: `Delete ${target.name}?`,
        text: this.confirmText(target),
        action: 'Delete',
        onConfirm: () => this.deleteType(target),
      });
    }
  }

  private deleteType(target: DeleteTarget): void {
    this.deleting.set(true);
    this.notice.set('');
    this.error.set('');
    this.portfolioEntriesService.deleteType(currentUserId(), this.summary().country, currentMonth(), target.code).subscribe({
      next: () => {
        this.deleting.set(false);
        this.notice.set(`Deleted ${target.name}.`);
        this.changed.emit();
      },
      error: (error: unknown) => {
        this.deleting.set(false);
        this.error.set(apiErrorMessage(error, `${target.name} could not be deleted.`));
      },
    });
  }

  private confirmText(target: DeleteTarget): string {
    const subs = target.subCount ? ` and its ${target.subCount} sub asset ${target.subCount === 1 ? 'type' : 'types'}` : '';
    const isLast = this.summary().assets.length === 1 && this.summary().assets[0].subAssets.length < 2;
    return (
      `${target.name}${subs} will be deleted from the ${this.summary().country} portfolio, with the current amounts. ` +
      'You can bring the type back in Edit with "Show hidden types", but not its amounts.' +
      (isLast || this.summary().assets.every((asset) => asset.assetType === target.code)
        ? ' It is the last entry: if earlier amounts are saved, the dashboard shows those instead.'
        : '')
    );
  }

  money(value: number): string {
    return this.mask(formatMoney(value, this.summary().currency));
  }

  signedMoney(value: number): string {
    return this.mask(formatSignedMoney(value, this.summary().currency));
  }
}
