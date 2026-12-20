import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { COLOR_TOKENS, RADIUS_TOKENS, SPACE_TOKENS, TYPE_TOKENS } from '../../core/admin/design-tokens';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { CardComponent } from '../../shared/ui/card.component';
import { DataColumn, DataTableComponent } from '../../shared/ui/data-table.component';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Design guide (admin only): every token and shared component as it renders in the current theme. Switch the theme to check both. */
@Component({
  selector: 'app-admin-design-page',
  standalone: true,
  imports: [
    BadgeComponent,
    CardComponent,
    DataTableComponent,
    DialogComponent,
    EmptyStateComponent,
    ErrorBannerComponent,
    RouterLink,
    ShellComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-design-page.component.html',
  styleUrl: './admin-design-page.component.scss',
})
export class AdminDesignPageComponent {
  readonly colors = COLOR_TOKENS;
  readonly types = TYPE_TOKENS;
  readonly spaces = SPACE_TOKENS;
  readonly radii = RADIUS_TOKENS;
  readonly tones = ['neutral', 'info', 'positive', 'negative', 'warning'] as const;
  readonly columns: DataColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'change', label: 'Change', numeric: true },
  ];
  readonly rows = [
    { name: 'Gain', change: '▲ +2.4%' },
    { name: 'Loss', change: '▼ −1.1%' },
  ];
  readonly dialogOpen = signal(false);
}
