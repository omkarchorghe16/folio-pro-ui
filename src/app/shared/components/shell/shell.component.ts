import { NgTemplateOutlet } from '@angular/common';
import { Component, HostListener, Input, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { UserInitial } from '../../../core/auth/user-initial';
import { AuthService } from '../../../core/auth/auth.service';
import { SITE_INFO } from '../../../core/site/site-info';
import { PreferencesService } from '../../../core/preferences/preferences.service';
import { FeatureFlagsService } from '../../../core/features/feature-flags.service';
import { HoldingDatesService } from '../../../core/holding-dates/holding-dates.service';
import { AlertBellComponent } from '../alert-bell/alert-bell.component';
import { DatesBellComponent } from '../dates-bell/dates-bell.component';
import { LegalLinksComponent } from '../legal-links/legal-links.component';
import { StockSearchComponent } from '../stock-search/stock-search.component';

/** One entry of a drop-down in the top bar: a page of one market. */
interface NavItem {
  label: string;
  url: string;
}
/** A top bar entry that has a US and an India page: a drop-down, or a plain link when only one of them is on. */
interface NavMenu {
  id: string;
  label: string;
  prefix: string;
  items: NavItem[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    AlertBellComponent,
    DatesBellComponent,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    StockSearchComponent,
    LegalLinksComponent,
  ],
  template: `
    <div class="shell-layout">
      <header class="topbar">
        <a class="brand" routerLink="/dashboard"
          ><span class="brand-mark">↗</span><span>Folio <b>Pro</b></span></a
        >
        <nav class="primary-nav" aria-label="Main navigation">
          @if (features.isEnabled('dashboard')) {
            <a routerLink="/dashboard" routerLinkActive="active">Dashboard</a>
          }
          @if (features.isEnabled('portfolio')) {
            <a routerLink="/portfolio" routerLinkActive="active">Portfolio</a>
          }
          <ng-container [ngTemplateOutlet]="menuTemplate" [ngTemplateOutletContext]="{ $implicit: menu('sectors') }" />
          @if (features.isEnabled('stocks')) {
            <a routerLink="/stocks" routerLinkActive="active">Stock screener</a>
          }
          @if (features.isEnabled('ipo')) {
            <a routerLink="/ipo" routerLinkActive="active">IPO</a>
          }
          <ng-container [ngTemplateOutlet]="menuTemplate" [ngTemplateOutletContext]="{ $implicit: menu('etfs') }" />
          @if (features.isEnabled('crypto')) {
            <a routerLink="/crypto" routerLinkActive="active">Crypto</a>
          }
          @if (features.isEnabled('mutual-funds')) {
            <a routerLink="/mutual-funds" routerLinkActive="active">Mutual Funds</a>
          }
          @if (features.isEnabled('compare')) {
            <a routerLink="/compare" routerLinkActive="active">Compare</a>
          }
          <ng-container [ngTemplateOutlet]="menuTemplate" [ngTemplateOutletContext]="{ $implicit: menu('watchlists') }" />
          <ng-template #menuTemplate let-menu>
            @if (menu && menu.items.length > 1) {
              <div class="nav-menu">
                <button
                  type="button"
                  class="nav-menu-button"
                  [class.active]="isOn(menu.prefix)"
                  aria-haspopup="true"
                  [attr.aria-expanded]="openMenu() === menu.id"
                  (click)="toggleMenu($event, menu.id)"
                >
                  {{ menu.label }} <span aria-hidden="true">▾</span>
                </button>
                @if (openMenu() === menu.id) {
                  <div class="nav-menu-list" role="group" [attr.aria-label]="menu.label">
                    @for (item of menu.items; track item.url) {
                      <a [routerLink]="item.url" routerLinkActive="active">{{ item.label }}</a>
                    }
                  </div>
                }
              </div>
            } @else if (menu && menu.items.length === 1) {
              <a [routerLink]="menu.items[0].url" routerLinkActive="active">{{ menu.items[0].label }}</a>
            }
          </ng-template>
        </nav>
        <div class="header-tools">
          <app-stock-search /><button
            class="icon-btn"
            type="button"
            [attr.aria-label]="preferences.theme() === 'DARK' ? 'Switch to the light theme' : 'Switch to the dark theme'"
            [title]="preferences.theme() === 'DARK' ? 'Light theme' : 'Dark theme'"
            (click)="preferences.toggleTheme()"
          >
            {{ preferences.theme() === 'DARK' ? '☀' : '☾' }}
          </button>
          @if (holdingDates.isAllowed()) {
            <app-dates-bell />
          }
          @if (auth.isAdmin()) {
            <app-alert-bell />
          }
          <a class="avatar" routerLink="/profile" aria-label="Profile">{{ userInitial.initial() || '•' }}</a>
        </div>
      </header>
      <div class="workspace" [class.workspace-wide-rail]="wideRail">
        <main class="main-panel">
          <ng-content></ng-content>
          <footer class="site-footer">
            <app-legal-links /><span>© {{ year }} {{ productName }}</span>
          </footer>
        </main>
        <aside class="tool-rail" aria-label="Tracking tools">
          @if (features.isEnabled('dashboard')) {
            <a routerLink="/dashboard" routerLinkActive="active">⌂<small>Dashboard</small></a>
          }
          @if (features.isEnabled('portfolio')) {
            <a routerLink="/portfolio" routerLinkActive="active">◷<small>Portfolio</small></a>
          }
          @if (features.isEnabled('sectors')) {
            <a routerLink="/sectors" routerLinkActive="active">◫<small>Sectors</small></a>
          }
          @if (features.isEnabled('stocks')) {
            <a routerLink="/stocks" routerLinkActive="active">☷<small>Screener</small></a>
          }
          @if (features.isEnabled('compare')) {
            <a routerLink="/compare" routerLinkActive="active">⇄<small>Compare</small></a>
          }
          @if (features.isEnabled('notes')) {
            <a routerLink="/notes" routerLinkActive="active">✎<small>Notes</small></a>
          }
          <a routerLink="/settings" routerLinkActive="active">⚙<small>Settings</small></a>
          @if (auth.isAdmin()) {
            <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" aria-label="Admin (side menu)"
              >⚒<small>Admin</small></a
            ><a routerLink="/admin/alerts" routerLinkActive="active" aria-label="Alerts (side menu)">⚑<small>Alerts</small></a
            ><a routerLink="/admin/logs" routerLinkActive="active" aria-label="Logs (side menu)">☰<small>Logs</small></a>
          }
          <button type="button" class="rail-signout" aria-label="Sign out" title="Sign out" (click)="signOut()">
            ⏻<small>Sign out</small>
          </button>
        </aside>
      </div>
    </div>
  `,
  styleUrl: './shell.component.scss',
})
export class ShellComponent implements OnInit {
  @Input() wideRail = false;
  protected readonly userInitial = inject(UserInitial);
  protected readonly holdingDates = inject(HoldingDatesService);
  /** The drop-down that is open, if any. */
  readonly openMenu = signal<string | null>(null);
  private readonly url = signal('');
  /** Sectors, ETFs and Watchlists each have a US and an India page; a page the person's role may not use is left out. */
  private readonly menus = computed<NavMenu[]>(() => {
    const pageOf = (key: string, label: string, path: string, noun: string): NavMenu => ({
      id: path,
      label,
      prefix: `/${path}`,
      items: this.features.isEnabled(key)
        ? this.features
            .enabledMarkets(key)
            .map((market) => ({ label: `${market === 'US' ? 'US' : 'India'} ${noun}`, url: `/${path}/${market.toLowerCase()}` }))
        : [],
    });
    const watchlists: NavItem[] = [
      ...(this.features.isEnabled('watchlist-us') ? [{ label: 'US Watchlist', url: '/watchlists/us' }] : []),
      ...(this.features.isEnabled('watchlist-india') ? [{ label: 'India Watchlist', url: '/watchlists/india' }] : []),
    ];
    return [
      pageOf('sectors', 'Sectors', 'sectors', 'Sectors'),
      pageOf('etfs', 'ETFs', 'etfs', 'ETFs'),
      { id: 'watchlists', label: 'Watchlists', prefix: '/watchlists', items: watchlists },
    ];
  });
  protected readonly year = new Date().getFullYear();
  protected readonly productName = SITE_INFO.productName;

  constructor(
    protected readonly auth: AuthService,
    protected readonly features: FeatureFlagsService,
    protected readonly preferences: PreferencesService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.userInitial.ensureLoaded();
    this.url.set(this.router.url);
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      this.openMenu.set(null);
      this.url.set(this.router.url);
    });
  }

  menu(id: string): NavMenu | undefined {
    return this.menus().find((candidate) => candidate.id === id);
  }

  /** True while the person is on a page of the menu, so its button is lit. */
  isOn(prefix: string): boolean {
    return this.url().startsWith(prefix);
  }

  toggleMenu(event: Event, id: string): void {
    event.stopPropagation();
    this.openMenu.update((open) => (open === id ? null : id));
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeMenus(): void {
    this.openMenu.set(null);
  }

  signOut(): void {
    this.auth.logout();
    this.features.reset();
    void this.router.navigateByUrl('/login');
  }
}
