import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AdminActivityComponent } from './admin-activity.component';

/** Sign-in activity page (admin only): everyone's sign-ins and the active sign-ins the admin can end. */
@Component({
  selector: 'app-admin-activity-page',
  standalone: true,
  imports: [AdminActivityComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>Sign-in activity</h1>
            <p>Who signed in, failed to, or signed out, and where each account is signed in now.</p>
          </div>
        </div>
        <app-admin-activity />
      </div>
    </app-shell>
  `,
  styles: '.back-link { display: inline-block; margin-bottom: 10px; color: var(--color-link); font-size: .8rem; }',
})
export class AdminActivityPageComponent {}
