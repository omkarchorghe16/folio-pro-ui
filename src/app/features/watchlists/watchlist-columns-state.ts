import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { currentUserId } from '../../core/auth/current-user';
import { WatchlistColumnPreferencesService } from '../../core/watchlists/watchlist-column-preferences.service';
import { DEFAULT_COLUMN_KEYS, columnKeysFromResponse } from './column-keys';
import { WatchlistColumnKey } from './watchlist-columns';
import { saveColumnsErrorMessage } from './watchlist-messages';

/** The table's columns: the saved choice, the editor popup and saving a new choice. */
export class WatchlistColumnsState {
  /** Columns shown in the table, in order. Always taken from the user's saved preferences (or the defaults). */
  readonly visibleKeys = signal<WatchlistColumnKey[]>([...DEFAULT_COLUMN_KEYS]);
  readonly editorOpen = signal(false);
  readonly editorMessage = signal('');
  readonly isSaving = signal(false);
  /** Only the newest column-preferences request may update the table, so a slow older response cannot win. */
  private requestId = 0;

  constructor(
    private readonly service: WatchlistColumnPreferencesService,
    private readonly setStatus: (message: string) => void,
  ) {}

  openEditor(): void {
    this.editorMessage.set('');
    this.editorOpen.set(true);
  }

  cancelEditor(): void {
    this.editorOpen.set(false);
    this.editorMessage.set('');
  }

  /** Starts a load that runs together with another one; false from `isCurrent` once a newer request began. */
  beginLoad(): number {
    return ++this.requestId;
  }

  isCurrent(requestId: number): boolean {
    return requestId === this.requestId;
  }

  save(columnKeys: WatchlistColumnKey[]): void {
    this.isSaving.set(true);
    this.editorMessage.set('');
    // Invalidate any preferences request still in flight; it would carry the old columns.
    this.requestId++;
    this.service.savePreferences(currentUserId(), columnKeys).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.editorOpen.set(false);
        this.editorMessage.set('');
        this.setStatus('Columns saved. Refreshing the watchlist columns…');
        this.refreshFromDatabase();
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        console.error('[Watchlist columns] Failed to save column preferences', error);
        // Keep the editor open so the user can retry; the table keeps showing what is in the database.
        this.editorMessage.set(saveColumnsErrorMessage(error));
      },
    });
  }

  /**
   * Fetches the user's saved columns (sorted by displayOrder). Never errors: a 404 means the user has
   * not saved any yet, and any other failure is logged; both fall back to the default columns.
   */
  fetch(): Observable<WatchlistColumnKey[]> {
    return this.service.getPreferences(currentUserId()).pipe(
      map((response) => {
        const savedColumns = columnKeysFromResponse(response);
        return savedColumns.length ? savedColumns : [...DEFAULT_COLUMN_KEYS];
      }),
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse && error.status === 404)) {
          console.error('[Watchlist columns] Failed to load column preferences; showing default columns', error);
        }
        return of([...DEFAULT_COLUMN_KEYS]);
      }),
    );
  }

  /** Re-reads the saved columns from the database and redraws the table with exactly those columns. */
  private refreshFromDatabase(): void {
    const requestId = this.beginLoad();
    this.fetch().subscribe((columnKeys) => {
      if (!this.isCurrent(requestId)) {
        return;
      }
      this.visibleKeys.set(columnKeys);
      this.setStatus(`${columnKeys.length} columns saved and loaded from your profile.`);
    });
  }
}
