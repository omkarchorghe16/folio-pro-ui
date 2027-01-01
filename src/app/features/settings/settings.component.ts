import { Choice, ChoiceToggleComponent } from '../../shared/ui/choice-toggle.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AuthService } from '../../core/auth/auth.service';
import { DataExportService } from '../../core/account/data-export.service';
import { Preferences, PreferencesService } from '../../core/preferences/preferences.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { MarketToggleComponent } from '../../shared/ui/market-toggle.component';
import { downloadTextFile } from '../../shared/utils/download-file';

/**
 * Settings: the choices that follow the account to every device (default market, hide amounts, date and number
 * format, compact tables), saved in folio-accounts-api; "Download my data"; and shortcuts to the account and
 * security screens.
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [ChoiceToggleComponent, ErrorBannerComponent, FormsModule, MarketToggleComponent, RouterLink, ShellComponent],
  templateUrl: './settings.component.html',
  styles: [
    `
      .panel-block {
        padding: 22px;
        display: grid;
        gap: 10px;
        align-content: start;
        min-width: 0;
      }
      .prefs {
        grid-column: span 2;
      }
      @media (max-width: 700px) {
        .prefs {
          grid-column: auto;
        }
      }
      .panel-header {
        margin-bottom: 8px;
      }
      .panel-header h3 {
        margin: 8px 0 0;
        font-size: 1.3rem;
      }
      label,
      .choice-name {
        color: var(--color-text-muted);
        font-size: 0.8rem;
      }
      select {
        width: 100%;
        min-width: 0;
        font: inherit;
        padding: 9px 10px;
        border-radius: var(--radius-md);
        border: 1px solid var(--color-border);
        background: var(--c-17171a);
        color: var(--color-text);
      }
      select:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
      }
      .check {
        display: flex;
        gap: 10px;
        align-items: center;
        margin-top: 8px;
        color: var(--color-text);
        font-size: 0.9rem;
      }
      .check input {
        width: 18px;
        height: 18px;
        accent-color: var(--color-primary);
      }
      .hint {
        margin: 0;
        color: var(--color-text-muted);
        font-size: 0.75rem;
      }
      .saved {
        margin: 0;
        color: var(--color-positive-text);
      }
      .setting-list {
        margin: 0;
        padding-left: 18px;
        display: grid;
        gap: 10px;
        color: var(--color-text-muted);
      }
      .setting-list a {
        color: var(--color-link);
        text-decoration: underline;
      }
    `,
  ],
})
export class SettingsComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(PreferencesService);
  private readonly dataExport = inject(DataExportService);

  protected readonly markets = ['US', 'INDIA'] as const;
  protected readonly themes: readonly Choice<Preferences['theme']>[] = [
    { value: 'DARK', label: 'Dark' },
    { value: 'LIGHT', label: 'Light' },
  ];
  protected readonly draft = signal<Preferences>(this.service.preferences());
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  protected readonly exporting = signal(false);
  protected readonly exportError = signal('');
  protected readonly exportNote = signal('');

  protected readonly changed = computed(() => {
    const now = this.service.preferences();
    const draft = this.draft();
    return (Object.keys(now) as (keyof Preferences)[]).some((key) => draft[key] !== now[key]);
  });

  ngOnInit(): void {
    this.service.load().subscribe((preferences) => this.draft.set(preferences));
  }

  protected download(): void {
    this.exporting.set(true);
    this.exportError.set('');
    this.exportNote.set('');
    this.dataExport.collect().subscribe({
      next: (data) => {
        const day = new Date().toISOString().slice(0, 10);
        downloadTextFile(`folio-pro-my-data-${day}.json`, JSON.stringify(data, null, 2));
        this.exporting.set(false);
        this.exportNote.set(
          data.unavailable.length ? `Downloaded, without: ${data.unavailable.join(', ')} (could not be read just now).` : 'Downloaded.',
        );
      },
      error: () => {
        this.exporting.set(false);
        this.exportError.set('Could not prepare your data. Try again.');
      },
    });
  }

  protected change(part: Partial<Preferences>): void {
    this.saved.set(false);
    this.draft.update((draft) => ({ ...draft, ...part }));
  }

  protected save(): void {
    this.busy.set(true);
    this.error.set('');
    this.saved.set(false);
    this.service.save(this.draft()).subscribe({
      next: (preferences) => {
        this.draft.set(preferences);
        this.busy.set(false);
        this.saved.set(true);
      },
      error: (failure: unknown) => {
        this.busy.set(false);
        this.error.set(accountsErrorMessage(failure, 'Could not save your settings. Try again.'));
      },
    });
  }
}
