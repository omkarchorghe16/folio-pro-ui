import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { ACCESS_ROLES, AccessRole, FeatureAccess, FeatureFlagsService } from '../../core/features/feature-flags.service';

/**
 * Page access by role (admin only): a table of pages by role with a switch in each cell. A change is saved in
 * folio-accounts-api at once and applies to everyone of that role within about half a minute.
 */
@Component({
  selector: 'app-admin-access',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
    <div class="card table-card">
      <table>
        <caption class="sr-only">Which role may open which page</caption>
        <thead>
          <tr>
            <th scope="col">Page</th>
            @for (role of roles; track role) { <th scope="col">{{ roleName(role) }}</th> }
          </tr>
        </thead>
        <tbody>
          @for (page of pages(); track page.key) {
            <tr>
              <th scope="row">{{ page.label }}</th>
              @for (role of roles; track role) {
                <td>
                  <label>
                    <input type="checkbox" role="switch" [checked]="page.access[role]" [disabled]="busy() === page.key + role"
                      [attr.aria-label]="page.label + ' for ' + roleName(role)" (change)="toggle(page, role, $event)">
                    <span class="state" [class.off]="!page.access[role]">{{ page.access[role] ? 'On' : 'Off' }}</span>
                  </label>
                </td>
              }
            </tr>
          } @empty {
            <tr><td [attr.colspan]="roles.length + 1">{{ loaded() ? '—' : 'Loading…' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
    <p class="note">Profile, Admin, Logs and Page access are always open to admins, and Profile to everyone. Turning a page off for
      a role hides it from the menus and sends a direct visit to the dashboard.</p>
  `,
  styles: `
    .table-card { overflow-x: auto; padding: 0; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px 16px; border-bottom: 1px solid var(--border); text-align: left; }
    thead th { color: var(--muted); font-size: .72rem; text-transform: uppercase; }
    tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }
    tbody th { font-weight: 600; }
    label { display: inline-flex; align-items: center; gap: 10px; cursor: pointer; }
    input { width: 18px; height: 18px; accent-color: var(--c-4b8cff); }
    input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .state { color: var(--c-87d9a8); font-size: .72rem; font-weight: 700; text-transform: uppercase; }
    .state.off { color: var(--c-ff8a8a); }
    .note { margin: 12px 0 0; color: var(--muted); font-size: .78rem; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class AdminAccessComponent implements OnInit {
  private readonly service = inject(FeatureFlagsService);

  readonly roles = ACCESS_ROLES;
  readonly pages = signal<FeatureAccess[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    this.service.loadAccess().subscribe({
      next: (matrix) => {
        this.pages.set(matrix);
        this.loaded.set(true);
      },
      error: (failure: unknown) => {
        this.loaded.set(true);
        this.error.set(accountsErrorMessage(failure, 'The page access could not be loaded.'));
      },
    });
  }

  roleName(role: AccessRole): string {
    return role === 'ADMIN' ? 'Admins' : 'Users';
  }

  toggle(page: FeatureAccess, role: AccessRole, event: Event): void {
    const input = event.target as HTMLInputElement;
    const wanted = input.checked;
    this.error.set('');
    this.busy.set(page.key + role);
    this.service.setAccess(page.key, role, wanted).subscribe({
      next: (matrix) => {
        this.pages.set(matrix);
        this.busy.set('');
        // The admin's own menu follows a change to the admin role at once.
        this.service.load().subscribe();
      },
      error: (failure: unknown) => {
        input.checked = !wanted;
        this.busy.set('');
        this.error.set(accountsErrorMessage(failure, `${page.label} could not be changed.`));
      },
    });
  }
}
