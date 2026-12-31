import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Injector,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { ConfirmComponent, ConfirmState } from '../../shared/ui/confirm-dialog.component';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { PortfolioMonth, currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { PortfolioEntriesService } from '../../core/portfolio/portfolio-entries.service';
import { DeleteButtonComponent } from '../../shared/components/delete-button/delete-button.component';
import { currencySymbol, currentMonth, formatMoney, formatSignedMoney, gainClass } from './dashboard-format';
import {
  AmountField,
  AmountRow,
  Amounts,
  AssetRow,
  RowField,
  addUp,
  allRows,
  amountsByCode,
  deleteSavedRow,
  findProblem,
  hasBothAmounts,
  isBlank,
  isSummed,
  isTuckedAway,
  nameError,
  newRow,
  parseAmount,
  replaceRow,
  retypedHeldTypes,
  setField,
  toRows,
  toSaveRequest,
  toggleHiddenRow,
  withNewSubAsset,
  withoutSubAsset,
} from './portfolio-entry-rows';
import { currentUserId } from '../../core/auth/current-user';

const MAX_NAME_LENGTH = 60;

/** Edits one country's current amounts. The backend stores them as the current calendar month; earlier months stay as they are. */
@Component({
  selector: 'app-portfolio-entry-dialog',
  standalone: true,
  imports: [ConfirmComponent, NgTemplateOutlet, DeleteButtonComponent, DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-entry-dialog.component.html',
  styleUrl: './portfolio-entry-dialog.component.scss',
})
export class PortfolioEntryDialogComponent implements OnInit, OnDestroy {
  readonly market = input.required<WatchlistMarket>();
  /** Asset type or sub asset type whose field gets focus when the dialog opens. */
  readonly focusCode = input<string | null>(null);
  readonly closed = output<void>();
  /** Emits the codes of the holding-backed asset types (STOCKS, ETFS, MUTUAL_FUNDS) whose amounts were changed. */
  readonly saved = output<string[]>();

  readonly maxNameLength = MAX_NAME_LENGTH;
  readonly amountFieldNames: AmountField[] = ['invested', 'value'];
  readonly rows = signal<AssetRow[]>([]);
  readonly notice = signal('');
  readonly error = signal('');
  readonly saving = signal(false);
  /** False until the amounts have loaded, so that a failed load cannot be saved over existing data. */
  readonly ready = signal(false);
  readonly loadFailed = signal(false);
  readonly showHidden = signal(false);
  private readonly monthIsSaved = signal(false);
  private readonly showErrors = signal(false);

  readonly currency = computed(() => currencyOf(this.market()));
  readonly symbol = computed(() => currencySymbol(this.currency()));
  /** Hidden asset types are listed while they hold amounts, until the hiding is saved, or on request. */
  readonly visibleRows = computed(() =>
    this.rows().filter((row) => this.showHidden() || !this.isTuckedAway(row) || row.subs.some((sub) => !isBlank(sub))),
  );
  readonly hiddenCount = computed(() => {
    const listed = this.rows().filter((row) => !this.isTuckedAway(row));
    return this.rows().length - listed.length + listed.flatMap((row) => row.subs).filter((sub) => this.isTuckedAway(sub)).length;
  });
  readonly totals = computed(() => addUp(allRows(this.rows())));

  protected readonly confirmation = new ConfirmState();
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly portfolioEntriesService = inject(PortfolioEntriesService);
  /** yyyy-MM, fixed while the dialog is open so that it saves the month it loaded. */
  private readonly month = currentMonth();
  /** Amounts as loaded, by code. */
  private loadedAmounts = new Map<string, Amounts>();
  private loadedRows = '';
  private loadSubscription?: Subscription;
  private focusPending = true;

  ngOnInit(): void {
    this.loadEntries();
  }

  ngOnDestroy(): void {
    this.loadSubscription?.unsubscribe();
  }

  inputId(code: string, field: RowField): string {
    return `entry-${code}-${field}`;
  }

  money(value: number): string {
    return formatMoney(value, this.currency());
  }

  signedMoney(value: number): string {
    return formatSignedMoney(value, this.currency());
  }

  gain(value: number): string {
    return gainClass(value);
  }

  updateRow(code: string, field: RowField, event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.rows.update((rows) => setField(rows, code, field, text));
  }

  /** Adds an empty row; it is stored with the next save. */
  addAssetType(): void {
    const row = { ...newRow('CUSTOM'), subs: [] };
    this.rows.update((rows) => [...rows, row]);
    this.focusName(row.code);
  }

  addSubAssetType(row: AssetRow): void {
    const sub = newRow('SUB');
    this.rows.update((rows) => replaceRow(rows, withNewSubAsset(row, sub)));
    this.focusName(sub.code);
  }

  /** A row that is not saved yet just goes away; a saved one is hidden and loses its amounts with the next save. */
  deleteRow(item: AmountRow, parent: AssetRow | null): void {
    if (!item.savedName) {
      if (parent) {
        this.removeSubAssetType(parent, item);
      } else {
        this.rows.update((rows) => rows.filter((row) => row.code !== item.code));
      }
      this.focusAddButton();
    } else {
      const subCount = parent ? 0 : (this.rows().find((row) => row.code === item.code)?.subs.length ?? 0);
      const subs = subCount ? ` and its ${subCount} sub asset ${subCount === 1 ? 'type' : 'types'}` : '';
      this.confirmation.ask({
        heading: `Delete ${item.savedName}?`,
        text: `${item.savedName}${subs} will be deleted. Amounts are removed when you save.`,
        action: 'Delete',
        onConfirm: () => {
          this.rows.update((rows) => deleteSavedRow(rows, item.code));
          this.notice.set(`Deleted ${item.savedName}. Save to apply.`);
          this.focusAddButton();
        },
      });
    }
  }

  /** The delete button that had the focus is gone. Waits until the popup, which holds the focus, is gone too. */
  private focusAddButton(): void {
    afterNextRender(() => document.getElementById('entry-add-asset-type')?.focus({ preventScroll: true }), { injector: this.injector });
  }

  removeSubAssetType(row: AssetRow, sub: AmountRow): void {
    this.rows.update((rows) => replaceRow(rows, withoutSubAsset(row, sub)));
  }

  visibleSubs(row: AssetRow): AmountRow[] {
    return row.subs.filter((sub) => this.showHidden() || !this.isTuckedAway(sub));
  }

  /** Takes effect with the next save. */
  toggleHidden(item: AmountRow): void {
    this.rows.update((rows) => toggleHiddenRow(rows, item, this.monthIsSaved(), this.loadedAmounts));
  }

  isSummed(row: AssetRow): boolean {
    return isSummed(row);
  }

  sumOf(row: AssetRow): { invested: number; value: number } {
    return addUp(row.subs);
  }

  isTuckedAway(row: AmountRow): boolean {
    return isTuckedAway(row, this.loadedAmounts.get(row.code));
  }

  isNameInvalid(row: AmountRow): boolean {
    return this.showErrors() && nameError(this.rows(), row) !== '';
  }

  /** An entered amount must be a number, and one filled field needs the other. */
  isInvalid(row: AmountRow, field: AmountField): boolean {
    if (!this.showErrors() || isBlank(row)) {
      return false;
    }
    return parseAmount(row[field]) === null || hasBothAmounts(this.rows(), row);
  }

  save(event: Event): void {
    event.preventDefault();
    if (!this.ready() || this.saving()) {
      return;
    }
    this.error.set('');
    this.showErrors.set(true);
    const problem = findProblem(this.rows());
    if (problem) {
      this.showError(problem.message, this.inputId(problem.code, problem.field));
      return;
    }
    const request = toSaveRequest(this.rows());
    const { entries, assetTypes, subAssetTypes } = request;
    if (!entries.length && !assetTypes.length && !subAssetTypes.length && !this.monthIsSaved()) {
      this.error.set('Enter at least one asset.');
      return;
    }
    if (!entries.length && this.monthIsSaved()) {
      this.confirmation.ask({
        heading: `Remove all current ${this.market()} entries?`,
        text: 'If earlier amounts are saved, the dashboard shows those instead.',
        action: 'Remove all',
        onConfirm: () => this.send(request),
      });
      return;
    }
    this.send(request);
  }

  private send(request: ReturnType<typeof toSaveRequest>): void {
    this.saving.set(true);
    this.portfolioEntriesService.saveMonth(currentUserId(), this.market(), this.month, request).subscribe({
      next: () => this.saved.emit(retypedHeldTypes(this.rows(), JSON.parse(this.loadedRows) as AssetRow[])),
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error, 'The amounts could not be saved.'));
      },
    });
  }

  requestClose(): void {
    if (this.saving()) {
      return;
    }
    if (!this.ready() || JSON.stringify(this.rows()) === this.loadedRows) {
      this.closed.emit();
      return;
    }
    this.confirmation.ask({
      heading: 'Discard your changes?',
      text: 'The amounts have changes that are not saved.',
      action: 'Discard',
      onConfirm: () => this.closed.emit(),
    });
  }

  private focusName(code: string): void {
    // Renders the new row now, so that it can take the focus.
    this.changeDetector.detectChanges();
    document.getElementById(this.inputId(code, 'name'))?.focus();
  }

  private showError(message: string, inputId: string): void {
    this.error.set(message);
    if (!document.getElementById(inputId)) {
      this.showHidden.set(true);
      this.changeDetector.detectChanges();
    }
    document.getElementById(inputId)?.focus();
  }

  loadEntries(): void {
    this.loadSubscription?.unsubscribe();
    this.loadFailed.set(false);
    this.ready.set(false);
    this.error.set('');
    this.showErrors.set(false);
    this.notice.set('Loading…');
    this.rows.set([]);
    this.loadSubscription = this.portfolioEntriesService.getMonth(currentUserId(), this.market(), this.month).subscribe({
      next: (month) => {
        if (!month.assetTypes || !month.subAssetTypes) {
          // An older folio-portfolio-api; saving an empty table would clear the month.
          this.notice.set('');
          this.loadFailed.set(true);
          this.error.set('Asset types could not be loaded. Restart the portfolio service (port 8081) to update it.');
          return;
        }
        this.monthIsSaved.set(month.saved);
        this.setRows(month);
        this.notice.set(!month.saved && month.sourceMonth ? 'Filled in with your last saved amounts; update and save.' : '');
        this.ready.set(true);
        this.focusFirstField();
      },
      error: (error: unknown) => {
        this.notice.set('');
        this.loadFailed.set(true);
        this.error.set(apiErrorMessage(error, 'The amounts could not be loaded.'));
      },
    });
  }

  private setRows(month: PortfolioMonth): void {
    const rows = toRows(month);
    this.loadedAmounts = amountsByCode(rows);
    this.loadedRows = JSON.stringify(rows);
    this.rows.set(rows);
  }

  /** Once per dialog, after the fields are enabled. */
  private focusFirstField(): void {
    if (!this.focusPending) {
      return;
    }
    this.focusPending = false;
    const row = this.rows().find((candidate) => candidate.code === this.focusCode()) ?? this.visibleRows()[0];
    const isSub = this.rows().some((candidate) => candidate.subs.some((sub) => sub.code === this.focusCode()));
    // A summed asset type has no field of its own; its first used sub asset type takes the focus.
    const code = isSub ? this.focusCode() : row && this.isSummed(row) ? row.subs.find((sub) => !isBlank(sub))?.code : row?.code;
    if (code) {
      setTimeout(() => document.getElementById(this.inputId(code, 'invested'))?.focus());
    }
  }
}
