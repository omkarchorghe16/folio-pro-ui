import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AdminUsersComponent } from './admin-users.component';

/** People and recovery page (admin only): who registered, who is locked out, and the help for someone who lost their way in. */
@Component({
  selector: 'app-admin-users-page',
  standalone: true,
  imports: [AdminUsersComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>People and recovery</h1>
            <p>Unlock a locked sign in or give a temporary password to someone who lost theirs. No email is sent.</p>
          </div>
        </div>
        <app-admin-users />
      </div>
    </app-shell>
  `,
  styles: '.back-link { display: inline-block; margin-bottom: 10px; color: var(--color-link); font-size: .8rem; }',
})
export class AdminUsersPageComponent {}
