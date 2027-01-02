import { AdminAccessLinksComponent, LinkChoice } from './admin-access-links.component';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import {
  ACCESS_ROLES,
  APP_PLATFORMS,
  AccessChange,
  AccessRole,
  AppPlatform,
  FeatureAccess,
  FeatureFlagsService,
  FeatureMarket,
  isLinkSwitch,
} from '../../core/features/feature-flags.service';

/** The switches of one role on one page, in the order of the columns. */
type Switch = 'page' | FeatureMarket;
const SWITCHES: readonly Switch[] = ['page', 'US', 'INDIA'];

const PLATFORM_NAMES: Readonly<Record<AppPlatform, string>> = { WEB: 'Web', IOS: 'iOS', ANDROID: 'Android' };
/** In a phone app an admin sees every page, so only users have switches there. */
const MOBILE_ROLES: readonly AccessRole[] = ['USER'];

type Matrices = Readonly<Partial<Record<AppPlatform, FeatureAccess[]>>>;

/**
 * Page and website access by app and role (admin only): the web app, iOS and Android each have a table of their own, and what is ticked in
 * one stays there while another is shown. One compact row per page, and for each role three switches on the same line (the page,
 * its US part and its India part; a dash where the page has no such part). Ticking and unticking only changes the table on
 * screen; **Submit** sends the switches that differ from what is saved in one call (`PUT /api/v1/admin/features`), and
 * only those are changed in the database. **Discard** goes back to what is saved. The saved choice applies to everyone of the
 * role within about half a minute. The links to other websites (AdminAccessLinksComponent) are below the table, have switches for
 * both roles in every app, and are saved by the same Submit.
 */
@Component({
  selector: 'app-admin-access',
  standalone: true,
  imports: [AdminAccessLinksComponent, ChoiceToggleComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-access.component.html',
  styleUrl: './admin-access.component.scss',
})
export class AdminAccessComponent implements OnInit {
  private readonly service = inject(FeatureFlagsService);

  /** The apps, each with how many of its ticks are not saved yet. */
  readonly platforms = computed(() =>
    APP_PLATFORMS.map((value) => {
      const unsaved = this.countOf(value);
      return { value, label: PLATFORM_NAMES[value] + (unsaved ? ` (${unsaved} unsaved)` : '') };
    }),
  );
  readonly platform = signal<AppPlatform>('WEB');
  readonly roles = computed(() => (this.platform() === 'WEB' ? ACCESS_ROLES : MOBILE_ROLES));
  readonly switches = SWITCHES;
  /** What is saved in the database. */
  private readonly savedByPlatform = signal<Matrices>({});
  readonly saved = computed(() => this.savedByPlatform()[this.platform()] ?? []);
  /** What the table shows: the saved values with the admin's ticks and unticks on top. */
  private readonly draftByPlatform = signal<Matrices>({});
  readonly draft = computed(() => this.draftByPlatform()[this.platform()] ?? []);
  readonly pages = computed(() => this.draft().filter((entry) => !isLinkSwitch(entry)));
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly message = signal('');

  /** The switches that differ from what is saved, grouped by page and role: exactly what Submit sends. */
  readonly changes = computed(() => this.changesOf(this.platform()));
  readonly count = computed(() => this.countOf(this.platform()));
  readonly status = computed(() => {
    const count = this.count();
    return count ? `${count} unsaved ${count === 1 ? 'change' : 'changes'}` : this.message();
  });

  ngOnInit(): void {
    this.load();
  }

  /** Shows another app's switches; unsaved ticks of the one before are kept. */
  choose(platform: AppPlatform): void {
    this.platform.set(platform);
    this.message.set('');
    this.error.set('');
    if (!this.savedByPlatform()[platform]) {
      this.load();
    }
  }

  countOf(platform: AppPlatform): number {
    return this.changesOf(platform).reduce((sum, change) => sum + Object.keys(change).length - 2, 0);
  }

  private load(): void {
    const platform = this.platform();
    this.loading.set(true);
    this.service.loadAccess(platform).subscribe({
      next: (matrix) => {
        this.show(platform, matrix);
        this.loading.set(false);
      },
      error: (failure: unknown) => {
        this.loading.set(false);
        this.error.set(accountsErrorMessage(failure, 'The page access could not be loaded.'));
      },
    });
  }

  private changesOf(platform: AppPlatform): AccessChange[] {
    const saved = new Map(this.savedByPlatform()[platform]?.map((page) => [page.key, page]));
    const changes: AccessChange[] = [];
    for (const page of this.draftByPlatform()[platform] ?? []) {
      const before = saved.get(page.key);
      if (!before) {
        continue;
      }
      for (const role of ACCESS_ROLES) {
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
    this.setDraft(
      this.draft().map((page) => {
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

  setLink({ key, role, isEnabled }: LinkChoice): void {
    this.message.set('');
    this.error.set('');
    this.setDraft(this.draft().map((entry) => (entry.key === key ? { ...entry, access: { ...entry.access, [role]: isEnabled } } : entry)));
  }

  discard(): void {
    this.setDraft(this.saved());
    this.message.set('');
    this.error.set('');
  }

  submit(): void {
    const changes = this.changes();
    if (!changes.length || this.saving()) {
      return;
    }
    const count = this.count();
    const platform = this.platform();
    this.saving.set(true);
    this.error.set('');
    this.service.saveAccess(platform, changes).subscribe({
      next: (matrix) => {
        this.show(platform, matrix);
        this.saving.set(false);
        this.message.set(`Saved ${count} ${count === 1 ? 'change' : 'changes'}.`);
        if (platform === 'WEB') {
          // The admin's own menu follows a change to the admin role at once.
          this.service.load().subscribe();
        }
      },
      error: (failure: unknown) => {
        // The table keeps the ticks so nothing is lost; the database kept its old values (all or none).
        this.saving.set(false);
        this.error.set(accountsErrorMessage(failure, 'The changes could not be saved. Nothing was changed.'));
      },
    });
  }

  private show(platform: AppPlatform, matrix: FeatureAccess[]): void {
    this.savedByPlatform.update((saved) => ({ ...saved, [platform]: matrix }));
    this.draftByPlatform.update((drafts) => ({ ...drafts, [platform]: matrix }));
  }

  private setDraft(matrix: FeatureAccess[]): void {
    this.draftByPlatform.update((all) => ({ ...all, [this.platform()]: matrix }));
  }
}
