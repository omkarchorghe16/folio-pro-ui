import { Component, Injector, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AlertsService } from './core/admin/alerts.service';
import { AnalysisWindows } from './core/ai/analysis-windows.service';
import { AuthService } from './core/auth/auth.service';
import { SessionWarningComponent } from './core/auth/session-warning.component';
import { SessionWatcher } from './core/auth/session-watcher';
import { NavigationStatusComponent } from './core/navigation/navigation-status.component';
import { AnalysisDockComponent } from './features/analysis-dock/analysis-dock.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AnalysisDockComponent, NavigationStatusComponent, SessionWarningComponent],
  template: `
    <div class="app-shell">
      <app-navigation-status />
      <app-session-warning />
      <router-outlet></router-outlet>
      @if (windows.windows().length) {
        @defer (on immediate) {
          <app-analysis-dock />
        }
      }
    </div>
  `,
})
export class AppComponent {
  protected readonly windows = inject(AnalysisWindows);

  constructor() {
    const auth = inject(AuthService);
    // Nobody sees the analyses the last person left minimized.
    effect(() => {
      if (!auth.isSignedIn()) {
        this.windows.clear();
      }
    });
    // Looks after the sign in of the open page: idle sign out, and a check of the session on the first click after a pause.
    inject(SessionWatcher).start();
    // The bell of an admin.
    inject(AlertsService).start();
    // The coming dates of the holdings, for the calendar in the top bar. Loaded apart, so the first page opens as fast as before.
    const injector = inject(Injector);
    import('./core/holding-dates/holding-dates.service')
      .then(({ HoldingDatesService }) => injector.get(HoldingDatesService).start())
      .catch((error: unknown) => console.error('[Holding dates] Could not start', error));
  }
}
