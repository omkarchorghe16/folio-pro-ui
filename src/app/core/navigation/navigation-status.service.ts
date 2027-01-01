import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, NavigationStart, Router } from '@angular/router';

/** A page that opens faster than this shows no progress. */
const SHOW_AFTER_MILLISECONDS = 150;
/** A page is loaded anew once; a second failure this soon is shown instead. */
const RELOAD_AGAIN_AFTER_MILLISECONDS = 20_000;
const RELOADED_KEY = 'folio-page-reloaded';
/** How Chrome, Firefox and Safari say that the file of a page could not be downloaded. */
const MISSING_FILE = /dynamically imported module|importing a module script failed|ChunkLoadError|loading chunk/i;

/**
 * What happens between a click in a menu and the page: the app shows progress while it takes time, and a click never ends
 * in nothing. After a new version is deployed, a tab opened before asks for page files that no longer exist; the address
 * is then loaded anew, which brings the new version (the sign in is kept). When the server does not answer either, a
 * message with a way to try again is shown.
 */
@Injectable({ providedIn: 'root' })
export class NavigationStatus {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** True while a page takes noticeable time to open. */
  readonly isOpening = signal(false);
  /** The address that could not be opened, until the next click. */
  readonly failedUrl = signal<string | null>(null);

  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.failedUrl.set(null);
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.isOpening.set(true), SHOW_AFTER_MILLISECONDS);
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError ||
        event instanceof NavigationSkipped
      ) {
        clearTimeout(this.timer);
        this.isOpening.set(false);
      }
    });
  }

  /** Called by the router for every navigation that failed. */
  async handleFailure(error: NavigationError): Promise<void> {
    console.error(`[Navigation] ${error.url} could not be opened`, error.error);
    const isMissingFile = MISSING_FILE.test(String((error.error as Error | undefined)?.message ?? error.error));
    if (isMissingFile && !this.wasJustReloaded(error.url) && (await this.serverAnswers())) {
      sessionStorage.setItem(RELOADED_KEY, JSON.stringify({ url: error.url, at: Date.now() }));
      this.load(error.url);
      return;
    }
    this.failedUrl.set(error.url);
  }

  /** Loads the address from the server, with the version it has now. */
  load(url: string): void {
    this.document.defaultView?.location.assign(url);
  }

  private wasJustReloaded(url: string): boolean {
    try {
      const last = JSON.parse(sessionStorage.getItem(RELOADED_KEY) ?? 'null') as { url: string; at: number } | null;
      return last?.url === url && Date.now() - last.at < RELOAD_AGAIN_AFTER_MILLISECONDS;
    } catch {
      return false;
    }
  }

  /** Without an answer, loading the address would replace the app with the browser's own error page. */
  private async serverAnswers(): Promise<boolean> {
    try {
      return (await fetch('/index.html', { cache: 'no-store' })).ok;
    } catch {
      return false;
    }
  }
}
