import { HttpErrorResponse, HttpEventType, HttpResponse } from '@angular/common/http';
import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { WatchlistGroup, WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { WatchlistExportService } from '../../../core/watchlists/watchlist-export.service';
import { WatchlistImportMarket, WatchlistImportService } from '../../../core/watchlists/watchlist-import.service';
import { importErrorMessage, importSummaryMessage } from '../watchlist-messages';
import { currentUserId } from '../../../core/auth/current-user';

const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024;

/** The Import CSV and Export CSV buttons of one market's watchlists. */
@Component({
  selector: 'app-watchlist-csv-actions',
  standalone: true,
  templateUrl: './watchlist-csv-actions.component.html',
  styles: [':host { display:contents; }'],
})
export class WatchlistCsvActionsComponent {
  @Input({ required: true }) market: WatchlistMarket = 'US';
  @Input() watchlists: WatchlistGroup[] = [];
  /** A line for the page's status message. */
  @Output() readonly status = new EventEmitter<string>();
  /** The server saved an import, so the lists must be read again. */
  @Output() readonly imported = new EventEmitter<void>();

  protected readonly isImporting = signal(false);
  protected readonly isExporting = signal(false);

  constructor(
    private readonly watchlistImportService: WatchlistImportService,
    private readonly watchlistExportService: WatchlistExportService,
  ) {}

  /**
   * Downloads every watchlist the user has in this market from the backend, in the import format: watchlist
   * names in row 1, each list's ticker symbols in its column from row 2. Works the same from any selected list.
   */
  exportCsv(): void {
    const market = this.market;
    this.isExporting.set(true);
    this.watchlistExportService.exportWatchlists(market, currentUserId()).subscribe({
      next: ({ blob, fileName }) => {
        this.isExporting.set(false);
        this.downloadFile(blob, fileName ?? `${market.toLowerCase()}-watchlists.csv`);
        const count = this.watchlists.filter((watchlist) => /^\d+$/.test(watchlist.id)).length;
        this.status.emit(`Exported all ${count} ${market} ${count === 1 ? 'watchlist' : 'watchlists'} as CSV.`);
      },
      error: (error: unknown) => {
        console.error(`[Watchlist CSV Export] Failed for ${market} watchlists`, error);
        this.isExporting.set(false);
        this.status.emit(
          error instanceof HttpErrorResponse && error.status === 0
            ? 'Could not reach the watchlist service (port 8081) to export the CSV.'
            : 'Exporting the CSV failed. Check the backend logs.',
        );
      },
    });
  }

  private downloadFile(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  importCsv(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }
    const input = event.target;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
      this.status.emit('CSV files must be 5 MB or smaller.');
      input.value = '';
      return;
    }
    const market: WatchlistImportMarket = this.market === 'US' ? 'USA' : 'India';
    this.isImporting.set(true);
    this.status.emit(`Uploading ${file.name} to ${market} watchlists…`);
    this.watchlistImportService.importWatchlists(file, market, currentUserId()).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress) {
          const percent = event.total ? Math.round((event.loaded / event.total) * 100) : undefined;
          this.status.emit(
            percent === undefined ? `Uploading ${file.name} to ${market} watchlists…` : `Uploading ${file.name}: ${percent}%`,
          );
          return;
        }
        if (event instanceof HttpResponse) {
          const response = event.body;
          if (!response) {
            this.status.emit('The server returned an empty import response. Check the backend logs.');
            console.error('[Watchlist CSV Import] Server returned an empty response body', {
              status: event.status,
              url: event.url,
            });
          } else {
            const names = response.watchlistNames.length ? ` Watchlists: ${response.watchlistNames.join(', ')}.` : '';
            this.status.emit(importSummaryMessage(response, market) + names);
            this.imported.emit();
          }
          this.isImporting.set(false);
          input.value = '';
        }
      },
      error: (error: unknown) => {
        this.status.emit(importErrorMessage(error));
        console.error('[Watchlist CSV Import] UI import failed', error);
        this.isImporting.set(false);
        input.value = '';
      },
      complete: () => {
        if (this.isImporting()) {
          this.status.emit('The upload ended without a server response. Check the browser console and backend logs.');
          console.error('[Watchlist CSV Import] Request completed without a response event');
          this.isImporting.set(false);
          input.value = '';
        }
      },
    });
  }
}
