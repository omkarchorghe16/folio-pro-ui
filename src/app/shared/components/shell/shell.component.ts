import { Component, Input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { SITE_INFO } from '../../../core/site/site-info';
import { PreferencesService } from '../../../core/preferences/preferences.service';
import { FeatureFlagsService } from '../../../core/features/feature-flags.service';
import { LegalLinksComponent } from '../legal-links/legal-links.component';
import { StockSearchComponent } from '../stock-search/stock-search.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, StockSearchComponent, LegalLinksComponent],
  template: `
    <div class="shell-layout">
      <header class="topbar">
        <a class="brand" routerLink="/dashboard"><span class="brand-mark">↗</span><span>Folio <b>Pro</b></span></a>
        <nav class="primary-nav" aria-label="Main navigation">
          @if (features.isEnabled('dashboard')) { <a routerLink="/dashboard" routerLinkActive="active">Dashboard</a> }
          @if (features.isEnabled('portfolio')) { <a routerLink="/portfolio" routerLinkActive="active">Portfolio</a> }
          @if (features.isEnabled('sectors')) { <a routerLink="/sectors" routerLinkActive="active">Sectors</a> }
          @if (features.isEnabled('stocks')) { <a routerLink="/stocks" routerLinkActive="active">Stock screener</a> }
          @if (features.isEnabled('ipo')) { <a routerLink="/ipo" routerLinkActive="active">IPO</a> }
          @if (features.isEnabled('etfs')) { <a routerLink="/etfs" routerLinkActive="active">ETFs</a> }
          @if (features.isEnabled('crypto')) { <a routerLink="/crypto" routerLinkActive="active">Crypto</a> }
          @if (features.isEnabled('mutual-funds')) { <a routerLink="/mutual-funds" routerLinkActive="active">Mutual Funds</a> }
          @if (features.isEnabled('watchlist-us')) { <a routerLink="/watchlists/us" routerLinkActive="active">US Watchlist</a> }
          @if (features.isEnabled('watchlist-india')) { <a routerLink="/watchlists/india" routerLinkActive="active">India Watchlist</a> }
        </nav>
        <div class="header-tools"><app-stock-search /><button class="icon-btn" type="button" [attr.aria-label]="preferences.theme() === 'DARK' ? 'Switch to the light theme' : 'Switch to the dark theme'" [title]="preferences.theme() === 'DARK' ? 'Light theme' : 'Dark theme'" (click)="preferences.toggleTheme()">{{ preferences.theme() === 'DARK' ? '☀' : '☾' }}</button><button class="icon-btn" aria-label="Notifications">♧</button><a class="avatar" routerLink="/profile" aria-label="Profile">A</a></div>
      </header>
      <div class="workspace" [class.workspace-wide-rail]="wideRail">
        <main class="main-panel"><ng-content></ng-content>
          <footer class="site-footer"><app-legal-links /><span>© {{ year }} {{ productName }}</span></footer></main>
        <aside class="tool-rail" aria-label="Tracking tools">
          @if (features.isEnabled('dashboard')) { <a routerLink="/dashboard" routerLinkActive="active">⌂<small>Dashboard</small></a> }@if (features.isEnabled('portfolio')) { <a routerLink="/portfolio" routerLinkActive="active">◷<small>Portfolio</small></a> }@if (features.isEnabled('sectors')) { <a routerLink="/sectors" routerLinkActive="active">◫<small>Sectors</small></a> }@if (features.isEnabled('stocks')) { <a routerLink="/stocks" routerLinkActive="active">☷<small>Screener</small></a> }<a routerLink="/settings" routerLinkActive="active">⚙<small>Settings</small></a>@if (auth.isAdmin()) { <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" aria-label="Admin (side menu)">⚒<small>Admin</small></a><a routerLink="/admin/logs" routerLinkActive="active" aria-label="Logs (side menu)">☰<small>Logs</small></a> }
          <button type="button" class="rail-signout" aria-label="Sign out" title="Sign out" (click)="signOut()">⏻<small>Sign out</small></button>
        </aside>
      </div>
    </div>
  `,
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  @Input() wideRail = false;
  protected readonly year = new Date().getFullYear();
  protected readonly productName = SITE_INFO.productName;

  constructor(
    protected readonly auth: AuthService,
    protected readonly features: FeatureFlagsService,
    protected readonly preferences: PreferencesService,
    private readonly router: Router,
  ) {}

  signOut(): void {
    this.auth.logout();
    this.features.reset();
    void this.router.navigateByUrl('/login');
  }
}
