import { HttpClient } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Injectable, Injector, effect, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { accountsUrl } from '../auth/accounts-url';
import { AiProvidersService } from '../ai/ai-providers.service';
import { AuthService } from '../auth/auth.service';
import { AiProvider, AiProviderChoice } from '../sectors/sector-research.models';
import { DateFormat, NumberFormat, displayFormats } from './display-format';

/** What the person chose on the Settings page, as folio-accounts-api keeps it for the account. */
export interface Preferences {
  /** Kept for the saved record only: the app always starts on Admin or the Dashboard (see `startRoute`). */
  startPage: string | null;
  defaultMarket: 'US' | 'INDIA';
  hideAmounts: boolean;
  dateFormat: DateFormat;
  numberFormat: NumberFormat;
  /** Tighter table rows. */
  compactTables: boolean;
  /** The provider a new analysis starts with; Gemini unless the person picked Groq, or Claude (admins only). */
  aiProvider: AiProvider;
  theme: Theme;
}

export type Theme = 'DARK' | 'LIGHT';

const THEME_KEY = 'folio-theme';

export const DEFAULT_PREFERENCES: Preferences = {
  startPage: null,
  defaultMarket: 'US',
  hideAmounts: false,
  dateFormat: 'DMY',
  numberFormat: 'AUTO',
  compactTables: false,
  aiProvider: 'GEMINI',
  theme: 'DARK',
};

/** The market in the spelling of a page: the pages of the IPO and ETF lists write India, the research pages INDIA. */
export function marketOf(preferences: Preferences, spelling: 'India'): 'US' | 'India';
export function marketOf(preferences: Preferences, spelling: 'INDIA'): 'US' | 'INDIA';
export function marketOf(preferences: Preferences, spelling: 'India' | 'INDIA'): string {
  return preferences.defaultMarket === 'US' ? 'US' : spelling;
}

/**
 * The signed-in person's Settings choices. Until the first answer, and when a load fails, the defaults apply, so a slow or
 * failed load never blocks a page. Forgotten at sign out.
 */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private loaded = false;

  readonly preferences = signal<Preferences>(DEFAULT_PREFERENCES);
  /**
   * The theme on screen. It starts as the last one used in this browser (the page already shows it, see index.html) and
   * changes only when preferences are loaded or saved, so signing out does not flip the sign in page to another theme.
   */
  readonly theme = signal<Theme>(storedTheme());

  constructor() {
    const auth = inject(AuthService);
    const body = this.document.body;
    // What the helpers of every page read, and the class that tightens every table.
    effect(() => {
      const { dateFormat, numberFormat, compactTables } = this.preferences();
      displayFormats.date.set(dateFormat);
      displayFormats.number.set(numberFormat);
      body.classList.toggle('compact-tables', compactTables);
    });
    effect(() => {
      const theme = this.theme();
      this.document.documentElement.dataset['theme'] = theme.toLowerCase();
      try {
        localStorage.setItem(THEME_KEY, theme.toLowerCase());
      } catch {
        /* private mode: the choice lasts for this visit */
      }
    });
    effect(() => {
      if (!auth.isSignedIn()) {
        this.loaded = false;
        this.preferences.set(DEFAULT_PREFERENCES);
      }
    });
  }

  /** Loads once per sign-in. Never fails. */
  ensureLoaded(): Observable<void> {
    return this.loaded ? of(undefined) : this.load().pipe(map(() => undefined));
  }

  load(): Observable<Preferences> {
    return this.http.get<Partial<Preferences> | null>(accountsUrl('/api/v1/accounts/me/preferences')).pipe(
      map((answer): Preferences => ({
        ...DEFAULT_PREFERENCES,
        ...(answer && !Array.isArray(answer) ? answer : {}),
        startPage: answer?.startPage ?? null,
      })),
      tap((preferences) => {
        this.preferences.set(preferences);
        this.theme.set(preferences.theme);
        this.loaded = true;
      }),
      catchError(() => of(this.preferences())),
    );
  }

  save(preferences: Preferences): Observable<Preferences> {
    return this.http.put<Preferences>(accountsUrl('/api/v1/accounts/me/preferences'), preferences).pipe(
      map((saved): Preferences => ({ ...saved, startPage: saved.startPage ?? null })),
      tap((saved) => {
        this.preferences.set(saved);
        this.theme.set(saved.theme);
        this.loaded = true;
      }),
    );
  }

  /** The top bar's sun and moon button: switches the theme at once and saves it; goes back if the save fails. */
  toggleTheme(): void {
    const previous = this.theme();
    const next: Theme = previous === 'DARK' ? 'LIGHT' : 'DARK';
    this.theme.set(next);
    this.save({ ...this.preferences(), theme: next }).subscribe({ error: () => this.theme.set(previous) });
  }

  /**
   * What to ask for when a person starts a new analysis. Gemini keeps its fallback to Groq (AUTO); Groq, when chosen, is
   * asked for alone.
   */
  analysisChoice(): AiProviderChoice {
    const chosen = this.defaultProvider();
    return chosen === 'GROQ' ? 'GROQ' : chosen === 'CLAUDE' ? 'CLAUDE' : 'AUTO';
  }

  /**
   * The provider a page shows first when nothing is saved: the one chosen in Settings. Claude counts only while this person
   * may use it (an admin, switched on); otherwise, for example after the admin switched it off, it is Gemini.
   */
  defaultProvider(): AiProvider {
    const chosen = this.preferences().aiProvider;
    return chosen === 'CLAUDE' && !this.injector.get(AiProvidersService).providers().includes('CLAUDE') ? 'GEMINI' : chosen;
  }

  /**
   * Where every sign in, and every visit to the sign in page while signed in, starts: Admin for an admin, the Dashboard for
   * anyone else. Not a Settings choice (an older saved `startPage` is kept but ignored).
   */
  startRoute(isAdmin: boolean): string {
    return isAdmin ? '/admin' : '/dashboard';
  }
}

function storedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'LIGHT' : 'DARK';
  } catch {
    return 'DARK';
  }
}
