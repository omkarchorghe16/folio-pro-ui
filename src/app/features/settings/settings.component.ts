import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AuthService } from '../../core/auth/auth.service';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { DataExportService } from '../../core/account/data-export.service';
import { PAGE_ROUTES, Preferences, PreferencesService } from '../../core/preferences/preferences.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { downloadTextFile } from '../../shared/utils/download-file';

/**
 * Settings: the choices that follow the account to every device (start page, default market, hide amounts, date and number
 * format, compact tables, AI provider), saved in folio-accounts-api; "Download my data"; and shortcuts to the account and
 * security screens.
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule, RouterLink, ShellComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <app-shell>
      <div class="page-shell">
        <div class="page-header">
          <div>
            <h1>Settings</h1>
            <p>Choose how Folio Pro starts and what it shows first. Saved with your account, so it follows you to every device.</p>
          </div>
        </div>

        <div class="list-grid">
          <form class="card panel-block prefs" (ngSubmit)="save()">
            <div class="panel-header">
              <span class="eyebrow">Preferences</span>
              <h3>Start and defaults</h3>
            </div>
            <label for="start-page">Page to open after sign in</label>
            <select id="start-page" name="startPage" [ngModel]="draft().startPage ?? ''" (ngModelChange)="change({ startPage: $event || null })">
              <option value="">{{ auth.isAdmin() ? 'Admin (default)' : 'Dashboard (default)' }}</option>
              @for (page of pages(); track page.key) { <option [value]="page.key">{{ page.label }}</option> }
            </select>

            <label for="default-market">Market to show first on Sectors, IPO and ETFs</label>
            <select id="default-market" name="defaultMarket" [ngModel]="draft().defaultMarket" (ngModelChange)="change({ defaultMarket: $event })">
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
            <select id="number-format" name="numberFormat" [ngModel]="draft().numberFormat" (ngModelChange)="change({ numberFormat: $event })">
              <option value="AUTO">Automatic: 12,34,567 for rupees, 1,234,567 for dollars</option>
              <option value="INTERNATIONAL">Always 1,234,567</option>
              <option value="INDIAN">Always 12,34,567</option>
            </select>

            <label for="ai-provider">AI provider for new analyses</label>
            <select id="ai-provider" name="aiProvider" [ngModel]="draft().aiProvider" (ngModelChange)="change({ aiProvider: $event })">
              <option value="GEMINI">Gemini (falls back to Groq if it gives nothing)</option>
              <option value="GROQ">Groq</option>
            </select>
            <p class="hint">Saved analyses are never replaced: this only decides which one is shown first and which provider writes a new one.</p>

            <label class="check" for="compact-tables">
              <input id="compact-tables" name="compactTables" type="checkbox" [ngModel]="draft().compactTables" (ngModelChange)="change({ compactTables: $event })">
              Compact tables (tighter rows and smaller text)
            </label>

            <label class="check" for="hide-amounts">
              <input id="hide-amounts" name="hideAmounts" type="checkbox" [ngModel]="draft().hideAmounts" (ngModelChange)="change({ hideAmounts: $event })">
              Hide money amounts on the Dashboard and Portfolio when they open
            </label>
            <p class="hint">The eye button on those pages still shows or hides amounts at any time.</p>

            @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
            @if (saved()) { <p class="saved" role="status">Saved.</p> }
            <div><button class="primary-button" type="submit" [disabled]="busy() || !changed()">{{ busy() ? 'Saving…' : 'Save' }}</button></div>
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
            <p class="hint">A JSON file with your profile, settings, portfolio entries, stock holdings, watchlists and crypto list.
              It is built in your browser from your own account, and nothing is sent anywhere.</p>
            @if (exportError()) { <p class="research-error" role="alert">{{ exportError() }}</p> }
            @if (exportNote()) { <p class="hint" role="status">{{ exportNote() }}</p> }
            <div><button class="secondary-button" type="button" [disabled]="exporting()" (click)="download()">{{ exporting() ? 'Preparing…' : 'Download my data' }}</button></div>
          </section>

          <section class="card panel-block">
            <div class="panel-header">
              <span class="eyebrow">Help</span>
              <h3>About Folio Pro</h3>
            </div>
            <ul class="setting-list">
              <li><a routerLink="/about">About and contact</a></li>
              <li><a routerLink="/disclaimer">Disclaimer</a>, <a routerLink="/privacy">Privacy policy</a> and <a routerLink="/terms">Terms of use</a></li>
            </ul>
          </section>
        </div>
      </div>
    </app-shell>
  `,
  styles: [
    `
      .panel-block { padding: 22px; display: grid; gap: 10px; align-content: start; min-width: 0; }
      .prefs { grid-column: span 2; }
      @media (max-width: 700px) { .prefs { grid-column: auto; } }
      .panel-header { margin-bottom: 8px; }
      .panel-header h3 { margin: 8px 0 0; font-size: 1.3rem; }
      label { color: var(--muted); font-size: .8rem; }
      select { width: 100%; min-width: 0; font: inherit; padding: 9px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--c-17171a); color: var(--c-dedee6); }
      select:focus-visible, input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
      .check { display: flex; gap: 10px; align-items: center; margin-top: 8px; color: var(--c-dedee6); font-size: .9rem; }
      .check input { width: 18px; height: 18px; accent-color: var(--c-4b8cff); }
      .hint { margin: 0; color: var(--muted); font-size: .75rem; }
      .saved { margin: 0; color: var(--c-87d9a8); }
      .setting-list { margin: 0; padding-left: 18px; display: grid; gap: 10px; color: var(--muted); }
      .setting-list a { color: var(--c-9dc0ff); }
    `,
  ],
})
export class SettingsComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(PreferencesService);
  private readonly features = inject(FeatureFlagsService);
  private readonly dataExport = inject(DataExportService);

  protected readonly draft = signal<Preferences>(this.service.preferences());
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  protected readonly exporting = signal(false);
  protected readonly exportError = signal('');
  protected readonly exportNote = signal('');

  /** The pages this person may open and the app knows a route for. */
  protected readonly pages = computed(() =>
    (this.features.features() ?? []).filter((feature) => feature.isEnabled && PAGE_ROUTES[feature.key]));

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
        this.exportNote.set(data.unavailable.length
          ? `Downloaded, without: ${data.unavailable.join(', ')} (could not be read just now).` : 'Downloaded.');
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
