import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import {
  ACCESS_ROLES,
  AccessChange,
  AccessRole,
  FeatureAccess,
  FeatureFlagsService,
  FeatureMarket,
} from '../../core/features/feature-flags.service';

/** The switches of one role on one page, in the order of the columns. */
type Switch = 'page' | FeatureMarket;
const SWITCHES: readonly Switch[] = ['page', 'US', 'INDIA'];

/**
 * Page access by role (admin only): one compact row per page, and for each role three switches on the same line (the page,
 * its US part and its India part; a dash where the page has no such part). Ticking and unticking only changes the table on
 * screen; **Submit** sends the switches that differ from what is saved in one call (`PUT /api/v1/admin/features`), and
 * only those are changed in the database. **Discard** goes back to what is saved. The saved choice applies to everyone of the
 * role within about half a minute.
 */
@Component({
  selector: 'app-admin-access',
  standalone: true,
  imports: [ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error()) {
      <app-error-banner [message]="error()" />
    }
    <div class="card table-card" tabindex="0" role="group" aria-label="Which role may open which page, and use which market table">
      <table>
        <caption class="sr-only">
          Which role may open which page, and use which market
        </caption>
        <thead>
          <tr>
            <th scope="col" rowspan="2" class="page-col">Page</th>
            @for (role of roles; track role) {
              <th scope="colgroup" colspan="3" class="group">{{ roleName(role) }}</th>
            }
          </tr>
          <tr>
            @for (role of roles; track role) {
              <th scope="col" class="sub first">Open</th>
              <th scope="col" class="sub">US</th>
              <th scope="col" class="sub">India</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (page of draft(); track page.key) {
            <tr>
              <th scope="row">{{ page.label }}</th>
              @for (role of roles; track role) {
                @for (sw of switches; track sw) {
                  <td class="cell" [class.first]="sw === 'page'" [class.changed]="differs(page.key, role, sw)">
                    @if (has(page, sw)) {
                      <input
                        type="checkbox"
                        [checked]="value(page, role, sw)"
                        [disabled]="saving()"
                        [class.dim]="sw !== 'page' && !value(page, role, 'page')"
                        [attr.aria-label]="label(page, role, sw)"
                        (change)="set(page.key, role, sw, $event)"
                      />
                    } @else {
                      <span class="none" aria-hidden="true">–</span>
                    }
                  </td>
                }
              }
            </tr>
          } @empty {
            <tr>
              <td colspan="7">{{ loaded() ? '—' : 'Loading…' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <div class="actions">
      <button class="primary-button" type="button" [disabled]="saving() || !changes().length" (click)="submit()">
        {{ saving() ? 'Saving…' : 'Submit' }}
      </button>
      <button class="secondary-button" type="button" [disabled]="saving() || !changes().length" (click)="discard()">Discard</button>
      <span class="count" role="status">{{ status() }}</span>
    </div>
    <p class="note">
      <strong>Open</strong> is the page itself. <strong>US</strong> and <strong>India</strong> are the markets a page shows; a market that
      is off is hidden on that page for the role, and a page whose markets are all off is closed. Mutual Funds is India only; Crypto and the
      two watchlist pages have no markets. A highlighted box is a change not saved yet: nothing reaches the database until you press Submit,
      and only the boxes you changed are updated.
    </p>
    <p class="note">
      Profile, Admin, Logs and Page access are always open to admins, and Profile to everyone. Turning a page off for a role hides it from
      the menus and sends a direct visit to the dashboard.
    </p>
  `,
  styles: `
    .table-card {
      overflow-x: auto;
      padding: 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.84rem;
    }
    th,
    td {
      padding: 5px 10px;
      border-bottom: 1px solid var(--color-border);
      text-align: center;
    }
    thead th {
      color: var(--color-text-muted);
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
    }
    .page-col,
    tbody th {
      text-align: left;
    }
    tbody th {
      font-weight: 600;
      white-space: nowrap;
    }
    .group {
      border-bottom: 1px solid var(--color-border);
      border-left: 1px solid var(--color-border);
      color: var(--color-text);
    }
    .first {
      border-left: 1px solid var(--color-border);
    }
    .sub {
      font-weight: 500;
    }
    tbody tr:last-child th,
    tbody tr:last-child td {
      border-bottom: 0;
    }
    tbody tr:hover {
      background: var(--color-primary-a9);
    }
    .cell {
      width: 64px;
    }
    .cell.changed {
      background: var(--color-primary-a9);
      box-shadow: inset 0 0 0 1px var(--color-primary);
    }
    input {
      width: 16px;
      height: 16px;
      margin: 0;
      vertical-align: middle;
      accent-color: var(--color-primary);
      cursor: pointer;
    }
    input.dim {
      opacity: 0.5;
    }
    input:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: 2px;
    }
    .none {
      color: var(--color-text-muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-top: 12px;
    }
    .count {
      color: var(--color-text-muted);
      font-size: 0.8rem;
    }
    .note {
      margin: 12px 0 0;
      color: var(--color-text-muted);
      font-size: 0.78rem;
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
  `,
})
export class AdminAccessComponent implements OnInit {
  private readonly service = inject(FeatureFlagsService);

  readonly roles = ACCESS_ROLES;
  readonly switches = SWITCHES;
  /** What is saved in the database. */
  readonly saved = signal<FeatureAccess[]>([]);
  /** What the table shows: the saved values with the admin's ticks and unticks on top. */
  readonly draft = signal<FeatureAccess[]>([]);
  readonly loaded = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly message = signal('');

  /** The switches that differ from what is saved, grouped by page and role: exactly what Submit sends. */
  readonly changes = computed<AccessChange[]>(() => {
    const saved = new Map(this.saved().map((page) => [page.key, page]));
    const changes: AccessChange[] = [];
    for (const page of this.draft()) {
      const before = saved.get(page.key);
      if (!before) {
        continue;
      }
      for (const role of this.roles) {
        const change: AccessChange = { key: page.key, role };
        if (this.value(page, role, 'page') !== this.value(before, role, 'page')) {
          change.isEnabled = this.value(page, role, 'page');
        }
        for (const market of page.markets ?? []) {
          if (this.value(page, role, market) !== this.value(before, role, market)) {
            change[market === 'US' ? 'usEnabled' : 'indiaEnabled'] = this.value(page, role, market);
          }
        }
        if (Object.keys(change).length > 2) {
          changes.push(change);
        }
      }
    }
    return changes;
  });

  readonly count = computed(() => this.changes().reduce((sum, change) => sum + Object.keys(change).length - 2, 0));
  readonly status = computed(() => {
    const count = this.count();
    return count ? `${count} unsaved ${count === 1 ? 'change' : 'changes'}` : this.message();
  });

  ngOnInit(): void {
    this.service.loadAccess().subscribe({
      next: (matrix) => {
        this.show(matrix);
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

  /** True when the page has this switch: every page has the page switch; a market switch only where the page has the market. */
  has(page: FeatureAccess, sw: Switch): boolean {
    return sw === 'page' || (page.markets ?? []).includes(sw);
  }

  value(page: FeatureAccess, role: AccessRole, sw: Switch): boolean {
    return sw === 'page' ? page.access[role] : page.marketAccess?.[sw]?.[role] !== false;
  }

  differs(key: string, role: AccessRole, sw: Switch): boolean {
    const now = this.draft().find((page) => page.key === key);
    const before = this.saved().find((page) => page.key === key);
    return !!now && !!before && this.has(now, sw) && this.value(now, role, sw) !== this.value(before, role, sw);
  }

  label(page: FeatureAccess, role: AccessRole, sw: Switch): string {
    const part = sw === 'page' ? '' : sw === 'US' ? ' US' : ' India';
    return `${page.label}${part} for ${this.roleName(role)}`;
  }

  /** Changes the table on screen only; nothing is sent until Submit. */
  set(key: string, role: AccessRole, sw: Switch, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.message.set('');
    this.error.set('');
    this.draft.update((pages) =>
      pages.map((page) => {
        if (page.key !== key) {
          return page;
        }
        if (sw === 'page') {
          return { ...page, access: { ...page.access, [role]: on } };
        }
        const market = page.marketAccess?.[sw] ?? { ADMIN: true, USER: true };
        return { ...page, marketAccess: { ...page.marketAccess, [sw]: { ...market, [role]: on } } };
      }),
    );
  }

  discard(): void {
    this.draft.set(this.saved());
    this.message.set('');
    this.error.set('');
  }

  submit(): void {
    const changes = this.changes();
    if (!changes.length || this.saving()) {
      return;
    }
    const count = this.count();
    this.saving.set(true);
    this.error.set('');
    this.service.saveAccess(changes).subscribe({
      next: (matrix) => {
        this.show(matrix);
        this.saving.set(false);
        this.message.set(`Saved ${count} ${count === 1 ? 'change' : 'changes'}.`);
        // The admin's own menu follows a change to the admin role at once.
        this.service.load().subscribe();
      },
      error: (failure: unknown) => {
        // The table keeps the ticks so nothing is lost; the database kept its old values (all or none).
        this.saving.set(false);
        this.error.set(accountsErrorMessage(failure, 'The changes could not be saved. Nothing was changed.'));
      },
    });
  }

  private show(matrix: FeatureAccess[]): void {
    this.saved.set(matrix);
    this.draft.set(matrix);
  }
}
