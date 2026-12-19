import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AuthService } from '../../core/auth/auth.service';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { PAGE_ROUTES, Preferences, PreferencesService } from '../../core/preferences/preferences.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';

/**
 * Settings: the choices that follow the account to every device (start page, default market, hide amounts), saved in
 * folio-accounts-api, and shortcuts to the account and security screens. Nothing here is mock data.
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
          <form class="card panel-block" (ngSubmit)="save()">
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
      .panel-block { padding: 22px; display: grid; gap: 10px; align-content: start; }
      .panel-header { margin-bottom: 8px; }
      .panel-header h3 { margin: 8px 0 0; font-size: 1.3rem; }
      label { color: var(--muted); font-size: .8rem; }
      select { font: inherit; padding: 9px 10px; border-radius: 8px; border: 1px solid var(--border); background: #17171a; color: #dedee6; }
      select:focus-visible, input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
      .check { display: flex; gap: 10px; align-items: center; margin-top: 8px; color: #dedee6; font-size: .9rem; }
      .check input { width: 18px; height: 18px; accent-color: #4b8cff; }
      .hint { margin: 0; color: var(--muted); font-size: .75rem; }
      .saved { margin: 0; color: #87d9a8; }
      .setting-list { margin: 0; padding-left: 18px; display: grid; gap: 10px; color: var(--muted); }
      .setting-list a { color: #9dc0ff; }
    `,
  ],
})
export class SettingsComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(PreferencesService);
  private readonly features = inject(FeatureFlagsService);

  protected readonly draft = signal<Preferences>(this.service.preferences());
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  /** The pages this person may open and the app knows a route for. */
  protected readonly pages = computed(() =>
    (this.features.features() ?? []).filter((feature) => feature.isEnabled && PAGE_ROUTES[feature.key]));

  protected readonly changed = computed(() => {
    const now = this.service.preferences();
    const draft = this.draft();
    return draft.startPage !== now.startPage || draft.defaultMarket !== now.defaultMarket || draft.hideAmounts !== now.hideAmounts;
  });

  ngOnInit(): void {
    this.service.load().subscribe((preferences) => this.draft.set(preferences));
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
