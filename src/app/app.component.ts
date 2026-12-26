import { Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AlertsService } from './core/admin/alerts.service';
import { AnalysisWindows } from './core/ai/analysis-windows.service';
import { AuthService } from './core/auth/auth.service';
import { SessionWatcher } from './core/auth/session-watcher';
import { AnalysisDockComponent } from './features/analysis-dock/analysis-dock.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AnalysisDockComponent],
  template: `
    <div class="app-shell">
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
  }
}
