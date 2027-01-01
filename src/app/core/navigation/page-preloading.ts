import { Injectable, inject } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, Observable, catchError, firstValueFrom, from, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';

/** The page on screen loads its own data first. */
const START_AFTER_MILLISECONDS = 2_500;

/**
 * Downloads the code of the other pages once the first one stands, one at a time so that the data calls keep their
 * connections. A click in the menu then opens its page at once, also after a new version replaced the files on the server.
 */
@Injectable({ providedIn: 'root' })
export class PagePreloading implements PreloadingStrategy {
  private readonly auth = inject(AuthService);
  private queue: Promise<unknown> | null = null;

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (!this.auth.isSignedIn() || (route.path?.startsWith('admin') && !this.auth.isAdmin())) {
      return EMPTY;
    }
    this.queue ??= new Promise((resolve) => setTimeout(resolve, START_AFTER_MILLISECONDS));
    // A page that cannot be downloaded now is asked for again when it is opened.
    this.queue = this.queue.then(() => firstValueFrom(load().pipe(catchError(() => of(null))), { defaultValue: null }));
    return from(this.queue);
  }
}
