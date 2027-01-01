import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { ACCESS_ROLES, AccessRole, FeatureAccess, FeatureFlagsService } from '../../core/features/feature-flags.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { RESEARCH_GROUPS, linkSwitch } from '../../shared/utils/research-links';

type OnOff = 'on' | 'off';

/**
 * Website links (admin only): which icons that open another website show beside a stock, an ETF or a mutual fund, for admins and
 * for users. Each click is saved at once (`PUT /api/v1/admin/features`) and applies on every page with the icon.
 */
@Component({
  selector: 'app-admin-links-page',
  standalone: true,
  imports: [ChoiceToggleComponent, ErrorBannerComponent, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-links-page.component.html',
  styleUrl: './admin-links-page.component.scss',
})
export class AdminLinksPageComponent implements OnInit {
  private readonly service = inject(FeatureFlagsService);

  protected readonly roles = ACCESS_ROLES;
  protected readonly choices: readonly { value: OnOff; label: string }[] = [
    { value: 'on', label: 'On' },
    { value: 'off', label: 'Off' },
  ];
  private readonly switches = signal<ReadonlyMap<string, FeatureAccess> | null>(null);
  protected readonly isLoaded = computed(() => this.switches() !== null);
  /** A website the service does not know yet has no switch, so it is left out. */
  protected readonly groups = computed(() =>
    RESEARCH_GROUPS.map((group) => ({
      key: group.key,
      title: group.title,
      rows: group.sites.flatMap((site) => {
        const saved = this.switches()?.get(linkSwitch(group, site));
        return saved ? [{ key: saved.key, name: site.name, icon: site.icon, access: saved.access }] : [];
      }),
    })).filter((group) => group.rows.length),
  );
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');

  ngOnInit(): void {
    this.service.loadAccess('WEB').subscribe({
      next: (matrix) => this.show(matrix),
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'The website links could not be loaded.')),
    });
  }

  protected roleName(role: AccessRole): string {
    return role === 'ADMIN' ? 'Admins' : 'Users';
  }

  protected set(row: { key: string; name: string; access: Record<AccessRole, boolean> }, role: AccessRole, choice: OnOff): void {
    const isEnabled = choice === 'on';
    if (this.saving() || row.access[role] === isEnabled) {
      return;
    }
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    this.service.saveAccess('WEB', [{ key: row.key, role, isEnabled }]).subscribe({
      next: (matrix) => {
        this.show(matrix);
        this.saving.set(false);
        this.message.set(`Saved: ${row.name} is ${choice} for ${this.roleName(role).toLowerCase()}.`);
        // The admin's own pages follow at once.
        this.service.load().subscribe();
      },
      error: (failure: unknown) => {
        this.saving.set(false);
        this.error.set(accountsErrorMessage(failure, 'The change could not be saved. Nothing was changed.'));
      },
    });
  }

  private show(matrix: FeatureAccess[]): void {
    this.switches.set(new Map(matrix.map((entry) => [entry.key, entry])));
  }
}
