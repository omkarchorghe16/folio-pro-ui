import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { EtfMarket } from '../../core/etf/etf.models';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { apiErrorMessage } from '../../core/http/api-error';

const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024;

/** The ETF page's CSV import and export buttons. The host adds no box, so the buttons sit in the page's action row. */
@Component({
  selector: 'app-etf-csv-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: contents; }',
  template: `
    @if (isAdmin()) {
      <button
        type="button"
        class="research-button icon-only"
        [disabled]="isBusy()"
        (click)="csvInput.click()"
        title="Import CSV"
        aria-label="Import CSV"
      >
        <svg
          class="button-icon"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M7 10l5 5 5-5M12 15V3" />
        </svg>
      </button>
      <input #csvInput type="file" hidden accept=".csv,text/csv" aria-label="Choose ETF CSV to import" (change)="importCsv($event)" />
    }
    <button
      type="button"
      class="research-button icon-only"
      [disabled]="isBusy()"
      (click)="exportCsv()"
      title="Export CSV"
      aria-label="Export CSV"
    >
      <svg
        class="button-icon"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <path d="M17 8l-5-5-5 5M12 3v12" />
      </svg>
    </button>
  `,
})
export class EtfCsvActionsComponent {
  readonly market = input.required<EtfMarket>();
  /** Progress and outcome, for the page to show. */
  readonly notice = output<string>();
  /** The market whose ETFs an import changed. */
  readonly imported = output<EtfMarket>();

  readonly isBusy = signal(false);
  /** Importing changes the shared catalog, so only admins get the button. */
  readonly isAdmin = inject(AuthService).isAdmin;
  private readonly etfCatalogService = inject(EtfCatalogService);

  exportCsv(): void {
    const market = this.market();
    this.isBusy.set(true);
    this.notice.emit('');
    this.etfCatalogService.exportCsv(market).subscribe({
      next: (blob) => {
        this.isBusy.set(false);
        this.download(blob, this.etfCatalogService.exportFileName(market));
        this.notice.emit(`Exported the ${market === 'India' ? 'India' : 'US'} ETFs as CSV.`);
      },
      error: (error: unknown) => {
        this.isBusy.set(false);
        this.notice.emit(apiErrorMessage(error, 'Exporting the CSV failed.'));
      },
    });
  }

  importCsv(event: Event): void {
    if (!this.isAdmin()) {
      return;
    }
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
      this.notice.emit('CSV files must be 5 MB or smaller.');
      input.value = '';
      return;
    }
    const market = this.market();
    this.isBusy.set(true);
    this.notice.emit(`Importing ${file.name}…`);
    this.etfCatalogService.importCsv(market, file).subscribe({
      next: (result) => {
        this.isBusy.set(false);
        input.value = '';
        const skipped = result.rowsSkipped
          ? ` ${result.rowsSkipped} ${result.rowsSkipped === 1 ? 'entry was' : 'entries were'} skipped.`
          : '';
        this.notice.emit(
          `Imported: ${result.categoriesAdded} new ETF types, ${result.etfsAdded} new ETFs, ` +
            `${result.membershipsAdded} ETFs placed in types.${skipped}`,
        );
        this.imported.emit(market);
      },
      error: (error: unknown) => {
        this.isBusy.set(false);
        input.value = '';
        this.notice.emit(
          error instanceof HttpErrorResponse && error.status === 0
            ? 'Could not reach the portfolio service (port 8081) to import the CSV.'
            : apiErrorMessage(error, 'Importing the CSV failed.'),
        );
      },
    });
  }

  private download(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}
