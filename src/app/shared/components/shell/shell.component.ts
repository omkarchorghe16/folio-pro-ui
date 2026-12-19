import { Component, Input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { StockSearchComponent } from '../stock-search/stock-search.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, StockSearchComponent],
  template: `
    <div class="shell-layout">
      <header class="topbar">
        <a class="brand" routerLink="/dashboard"><span class="brand-mark">↗</span><span>Folio <b>Pro</b></span></a>
        <nav class="primary-nav" aria-label="Main navigation">
          <a routerLink="/dashboard" routerLinkActive="active">Dashboard</a>
          <a routerLink="/portfolio" routerLinkActive="active">Portfolio</a>
          <a routerLink="/sectors" routerLinkActive="active">Sectors</a>
          <a routerLink="/stocks" routerLinkActive="active">Stock screener</a>
          <a routerLink="/ipo" routerLinkActive="active">IPO</a>
          <a routerLink="/etfs" routerLinkActive="active">ETFs</a>
          <a routerLink="/crypto" routerLinkActive="active">Crypto</a>
          <a routerLink="/mutual-funds" routerLinkActive="active">Mutual Funds</a>
          <a routerLink="/watchlists/us" routerLinkActive="active">US Watchlist</a>
          <a routerLink="/watchlists/india" routerLinkActive="active">India Watchlist</a>
          @if (auth.isAdmin()) { <a routerLink="/admin" routerLinkActive="active">Admin</a> }
        </nav>
        <div class="header-tools"><app-stock-search /><button class="icon-btn" aria-label="Notifications">♧</button><button class="icon-btn" type="button" aria-label="Sign out" title="Sign out" (click)="signOut()">⏻</button><a class="avatar" routerLink="/profile" aria-label="Profile">A</a></div>
      </header>
      <div class="workspace" [class.workspace-wide-rail]="wideRail">
        <main class="main-panel"><ng-content></ng-content></main>
        <aside class="tool-rail" aria-label="Tracking tools">
          <a routerLink="/dashboard" routerLinkActive="active">⌂<small>Dashboard</small></a><a routerLink="/portfolio" routerLinkActive="active">◷<small>Portfolio</small></a><a routerLink="/sectors" routerLinkActive="active">◫<small>Sectors</small></a><a routerLink="/stocks" routerLinkActive="active">☷<small>Screener</small></a><a routerLink="/settings" routerLinkActive="active">⚙<small>Settings</small></a>@if (auth.isAdmin()) { <a routerLink="/admin" routerLinkActive="active" aria-label="Admin (side menu)">⚒<small>Admin</small></a> }
        </aside>
      </div>
    </div>
  `,
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  @Input() wideRail = false;

  constructor(protected readonly auth: AuthService, private readonly router: Router) {}

  signOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
