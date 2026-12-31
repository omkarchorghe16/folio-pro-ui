import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AdminAccessComponent } from './admin-access.component';

/** Page access by role (admin only): which pages admins and users can open in the web app, and users in the phone apps. */
@Component({
  selector: 'app-admin-access-page',
  standalone: true,
  imports: [AdminAccessComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>Page access by role</h1>
            <p>
              Give admins everything and users only the pages you choose, separately for the web, iOS and Android apps. The choice is saved
              in the database and applies to everyone of the role.
            </p>
          </div>
        </div>
        <app-admin-access />
      </div>
    </app-shell>
  `,
  styles: '.back-link { display: inline-block; margin-bottom: 10px; color: var(--color-link); font-size: .8rem; }',
})
export class AdminAccessPageComponent {}
