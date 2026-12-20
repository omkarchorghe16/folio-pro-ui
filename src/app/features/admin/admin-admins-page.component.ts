import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AdminAccountsComponent } from './admin-accounts.component';

/** Admin accounts page (admin only): the list of admins, a form to add one, and a password reset for each. */
@Component({
  selector: 'app-admin-admins-page',
  standalone: true,
  imports: [AdminAccountsComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>Admin accounts</h1>
            <p>See who can sign in as an admin, add another admin, or set a new password.</p>
          </div>
        </div>
        <app-admin-accounts />
      </div>
    </app-shell>
  `,
  styles: '.back-link { display: inline-block; margin-bottom: 10px; color: var(--color-link); font-size: .8rem; }',
})
export class AdminAdminsPageComponent {}
