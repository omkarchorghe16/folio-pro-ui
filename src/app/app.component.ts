import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionWatcher } from './core/auth/session-watcher';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <div class="app-shell">
      <router-outlet></router-outlet>
    </div>
  `,
})
export class AppComponent {
  constructor() {
    // Looks after the sign in of the open page: idle sign out, and a check of the session on the first click after a pause.
    inject(SessionWatcher).start();
  }
}
