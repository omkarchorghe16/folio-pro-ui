import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth/auth.guard';
import { LoginComponent } from './features/login/login.component';
import { StocksComponent } from './features/stocks/stocks.component';
import { SettingsComponent } from './features/settings/settings.component';
import { AdminComponent } from './features/admin/admin.component';

/** Loaded on demand to keep the initial bundle within its budget. */
const loadWatchlists = () =>
  import('./features/watchlists/watchlists.component').then((module) => module.WatchlistsComponent);

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  {
    // Loaded on demand to keep the initial bundle within its budget (it brings Angular Forms).
    path: 'register',
    loadComponent: () => import('./features/register/register.component').then((module) => module.RegisterComponent),
    title: 'Create account',
  },
  {
    // Everything except sign in and registration needs a signed-in person.
    path: '',
    canActivateChild: [authGuard],
    children: [
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((module) => module.DashboardComponent),
        title: 'Dashboard',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'portfolio',
        loadComponent: () => import('./features/portfolio/portfolio.component').then((module) => module.PortfolioComponent),
        title: 'Portfolio',
      },
      { path: 'stocks', component: StocksComponent },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'stock/:market/:symbol',
        loadComponent: () => import('./features/stock-page/stock-page.component').then((module) => module.StockPageComponent),
        title: 'Stock analysis',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'ipo',
        loadComponent: () => import('./features/ipo/ipo.component').then((module) => module.IpoComponent),
        title: 'IPO Screen',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'etfs',
        loadComponent: () => import('./features/etf/etf.component').then((module) => module.EtfComponent),
        title: 'ETFs',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'crypto',
        loadComponent: () => import('./features/crypto/crypto.component').then((module) => module.CryptoComponent),
        title: 'Crypto',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'mutual-funds',
        loadComponent: () =>
          import('./features/mutual-funds/mutual-funds.component').then((module) => module.MutualFundsComponent),
        title: 'Mutual Funds',
      },
      { path: 'watchlists', redirectTo: 'watchlists/us', pathMatch: 'full' },
      { path: 'watchlists/us', loadComponent: loadWatchlists, data: { market: 'US' }, title: 'US Watchlist' },
      { path: 'watchlists/india', loadComponent: loadWatchlists, data: { market: 'India' }, title: 'India Watchlist' },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'sectors',
        loadComponent: () => import('./features/sectors/sectors.component').then((module) => module.SectorsComponent),
        title: 'Sectors',
      },
      {
      // Loaded on demand to keep the initial bundle within its budget (it brings Angular Forms).
      path: 'profile',
      loadComponent: () => import('./features/profile/profile.component').then((module) => module.ProfileComponent),
      title: 'Profile',
    },
      { path: 'settings', component: SettingsComponent },
      { path: 'admin', component: AdminComponent, title: 'Admin', canActivate: [adminGuard] },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
