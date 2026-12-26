import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AiProvidersService } from '../../core/ai/ai-providers.service';
import { AiProvider } from '../../core/sectors/sector-research.models';
import { AuthService } from '../../core/auth/auth.service';
import { DataExportService } from '../../core/account/data-export.service';
import { Preferences, PreferencesService } from '../../core/preferences/preferences.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { downloadTextFile } from '../../shared/utils/download-file';

/**
 * Settings: the choices that follow the account to every device (default market, hide amounts, date and number
 * format, compact tables, AI provider), saved in folio-accounts-api; "Download my data"; and shortcuts to the account and
 * security screens.
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [ErrorBannerComponent, FormsModule, RouterLink, ShellComponent],
  template: `
    <app-shell>
      <div class="page-shell">
        <div class="page-header">
          <div>
            <h1>Settings</h1>
            <p>
              Choose what Folio Pro shows first and how it formats numbers. You always start on the Dashboard (Admin for an admin). Saved
              with your account, so it follows you to every device.
            </p>
          </div>
        </div>

        <div class="list-grid">
          <form class="card panel-block prefs" (ngSubmit)="save()">
            <div class="panel-header">
              <span class="eyebrow">Preferences</span>
              <h3>Start and defaults</h3>
            </div>
            <label for="default-market">Market to show first on Sectors, IPO and ETFs</label>
            <select
              id="default-market"
              name="defaultMarket"
              [ngModel]="draft().defaultMarket"
              (ngModelChange)="change({ defaultMarket: $event })"
            >
              <option value="US">US</option>
              <option value="INDIA">India</option>
            </select>

            <label for="theme">Theme</label>
            <select id="theme" name="theme" [ngModel]="draft().theme" (ngModelChange)="change({ theme: $event })">
              <option value="DARK">Dark (default)</option>
              <option value="LIGHT">Light</option>
            </select>

            <label for="date-format">Date format</label>
            <select id="date-format" name="dateFormat" [ngModel]="draft().dateFormat" (ngModelChange)="change({ dateFormat: $event })">
              <option value="DMY">19 Dec 2026</option>
              <option value="MDY">Dec 19, 2026</option>
              <option value="ISO">2026-12-19</option>
            </select>

            <label for="number-format">Number format</label>
            <select
              id="number-format"
              name="numberFormat"
              [ngModel]="draft().numberFormat"
              (ngModelChange)="change({ numberFormat: $event })"
            >
              <option value="AUTO">Automatic: 12,34,567 for rupees, 1,234,567 for dollars</option>
              <option value="INTERNATIONAL">Always 1,234,567</option>
              <option value="INDIAN">Always 12,34,567</option>
            </select>

            <label for="ai-provider">AI provider for new analyses</label>
            <select id="ai-provider" name="aiProvider" [ngModel]="draft().aiProvider" (ngModelChange)="change({ aiProvider: $event })">
              @if (offers('GEMINI')) {
                <option value="GEMINI">Gemini (falls back to Groq if it gives nothing)</option>
              }
              @if (offers('GROQ')) {
                <option value="GROQ">Groq</option>
              }
              @if (offers('CLAUDE')) {
                <option value="CLAUDE">Claude, paid</option>
              }
            </select>
            <p class="hint">
              Saved analyses are never replaced: this only decides which one is shown first and which provider writes a new one.
            </p>

            <label class="check" for="compact-tables">
              <input
                id="compact-tables"
                name="compactTables"
                type="checkbox"
                [ngModel]="draft().compactTables"
                (ngModelChange)="change({ compactTables: $event })"
              />
              Compact tables (tighter rows and smaller text)
            </label>

            <label class="check" for="hide-amounts">
              <input
                id="hide-amounts"
                name="hideAmounts"
                type="checkbox"
                [ngModel]="draft().hideAmounts"
                (ngModelChange)="change({ hideAmounts: $event })"
              />
              Hide money amounts on the Dashboard and Portfolio when they open
            </label>
            <p class="hint">The eye button on those pages still shows or hides amounts at any time.</p>

            @if (error()) {
              <app-error-banner [message]="error()" />
            }
            @if (saved()) {
              <p class="saved" role="status">Saved.</p>
            }
            <div>
              <button class="primary-button" type="submit" [disabled]="busy() || !changed()">{{ busy() ? 'Saving…' : 'Save' }}</button>
            </div>
          </form>

          <section class="card panel-block">
            <div class="panel-header">
              <span class="eyebrow">Account</span>
              <h3>Security and profile</h3>
            </div>
            <ul class="setting-list">
              <li><a routerLink="/profile">Edit your profile</a>: name, location, income and investment goals</li>
              <li><a routerLink="/profile">Change your password</a>: also ends your other sign-ins</li>
              <li><a routerLink="/profile">See where you are signed in</a> and your recent activity</li>
            </ul>
          </section>

          <section class="card panel-block">
            <div class="panel-header">
              <span class="eyebrow">Your data</span>
              <h3>Download my data</h3>
            </div>
            <p class="hint">
              A JSON file with your profile, settings, portfolio entries, stock holdings, watchlists and crypto list. It is built in your
              browser from your own account, and nothing is sent anywhere.
            </p>
            @if (exportError()) {
              <app-error-banner [message]="exportError()" />
            }
            @if (exportNote()) {
              <p class="hint" role="status">{{ exportNote() }}</p>
            }
            <div>
              <button class="secondary-button" type="button" [disabled]="exporting()" (click)="download()">
                {{ exporting() ? 'Preparing…' : 'Download my data' }}
              </button>
            </div>
          </section>

          <section class="card panel-block">
            <div class="panel-header">
              <span class="eyebrow">Help</span>
              <h3>About Folio Pro</h3>
            </div>
            <ul class="setting-list">
              <li><a routerLink="/about">About and contact</a></li>
              <li>
                <a routerLink="/disclaimer">Disclaimer</a>, <a routerLink="/privacy">Privacy policy</a> and
                <a routerLink="/terms">Terms of use</a>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </app-shell>
  `,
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
      label {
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
  /** Only the providers switched on under Admin > AI providers are offered. */
  private readonly aiProviders = inject(AiProvidersService);
  protected offers(provider: AiProvider): boolean {
    return this.aiProviders.providers().includes(provider);
  }
  private readonly dataExport = inject(DataExportService);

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
