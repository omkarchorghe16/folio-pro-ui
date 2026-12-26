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
  templateUrl: './admin-access.component.html',
  styleUrl: './admin-access.component.scss',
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
