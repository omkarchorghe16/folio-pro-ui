import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ACCESS_ROLES, AccessRole, FeatureAccess } from '../../core/features/feature-flags.service';
import { ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { RESEARCH_GROUPS, linkSwitch } from '../../shared/utils/research-links';

type OnOff = 'on' | 'off';

/** A website switched on or off for one role. */
export interface LinkChoice {
  key: string;
  role: AccessRole;
  isEnabled: boolean;
}

/**
 * The website links part of Page and website access: an On / Off toggle for each website, kind of page and role, for the app that
 * is picked above it. It only shows the choices and reports a click; AdminAccessComponent keeps them and saves them with Submit.
 */
@Component({
  selector: 'app-admin-access-links',
  standalone: true,
  imports: [ChoiceToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-access-links.component.html',
  styleUrl: './admin-access-links.component.scss',
})
export class AdminAccessLinksComponent {
  /** The switches as they stand on screen, pages included; only those of websites are shown. */
  readonly switches = input.required<readonly FeatureAccess[]>();
  /** The same as saved, to mark what is not saved yet. */
  readonly saved = input.required<readonly FeatureAccess[]>();
  readonly disabled = input(false);
  readonly chosen = output<LinkChoice>();

  protected readonly roles = ACCESS_ROLES;
  protected readonly choices: readonly { value: OnOff; label: string }[] = [
    { value: 'on', label: 'On' },
    { value: 'off', label: 'Off' },
  ];
  /** A website the service does not know yet has no switch, so it is left out. */
  protected readonly groups = computed(() => {
    const shown = new Map(this.switches().map((entry) => [entry.key, entry]));
    const saved = new Map(this.saved().map((entry) => [entry.key, entry]));
    return RESEARCH_GROUPS.map((group) => ({
      key: group.key,
      title: group.title,
      rows: group.sites.flatMap((site) => {
        const entry = shown.get(linkSwitch(group, site));
        return entry
          ? [
              {
                key: entry.key,
                name: site.name,
                icon: site.icon,
                access: entry.access,
                before: saved.get(entry.key)?.access ?? entry.access,
              },
            ]
          : [];
      }),
    })).filter((group) => group.rows.length);
  });

  protected roleName(role: AccessRole): string {
    return role === 'ADMIN' ? 'Admins' : 'Users';
  }

  protected choose(row: { key: string; access: Record<AccessRole, boolean> }, role: AccessRole, choice: OnOff): void {
    const isEnabled = choice === 'on';
    if (row.access[role] !== isEnabled) {
      this.chosen.emit({ key: row.key, role, isEnabled });
    }
  }
}
