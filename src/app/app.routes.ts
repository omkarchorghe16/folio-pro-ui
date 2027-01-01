import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { rememberedMarket } from './shared/state/market-memory';
import { adminGuard, authGuard } from './core/auth/auth.guard';
import { featureGuard } from './core/features/feature.guard';
import { marketRoutes } from './core/features/market-routes';

/** Loaded on demand to keep the initial bundle within its budget. */
const loadWatchlists = () => import('./features/watchlists/watchlists.component').then((module) => module.WatchlistsComponent);

const loadLegal = () => import('./features/about/legal-page.component').then((module) => module.LegalPageComponent);

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', loadComponent: () => import('./features/login/login.component').then((module) => module.LoginComponent) },
  {
    // Loaded on demand to keep the initial bundle within its budget (it brings Angular Forms).
    path: 'register',
    loadComponent: () => import('./features/register/register.component').then((module) => module.RegisterComponent),
    title: 'Create account',
  },
  // Pages opened from an emailed link, or to ask for one: open to everyone.
  {
    path: 'forgot-password',
    loadComponent: () => import('./features/recovery/forgot-password.component').then((module) => module.ForgotPasswordComponent),
    title: 'Forgot password',
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/recovery/reset-password.component').then((module) => module.ResetPasswordComponent),
    title: 'Choose a new password',
  },
  {
    path: 'confirm-email',
    loadComponent: () => import('./features/recovery/confirm-email.component').then((module) => module.ConfirmEmailComponent),
    title: 'Confirm your new email',
  },
  // About and legal pages are open to everyone, signed in or not.
  {
    path: 'about',
    loadComponent: () => import('./features/about/about.component').then((module) => module.AboutComponent),
    title: 'About',
  },
  { path: 'disclaimer', loadComponent: loadLegal, data: { legal: 'disclaimer' }, title: 'Disclaimer' },
  { path: 'privacy', loadComponent: loadLegal, data: { legal: 'privacy' }, title: 'Privacy policy' },
  { path: 'terms', loadComponent: loadLegal, data: { legal: 'terms' }, title: 'Terms of use' },
  {
    // Everything except sign in and registration needs a signed-in person.
    path: '',
    canActivateChild: [authGuard],
    children: [
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'dashboard',
        canActivate: [featureGuard('dashboard')],
        loadComponent: () => import('./features/dashboard/dashboard.component').then((module) => module.DashboardComponent),
        title: 'Dashboard',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'portfolio',
        canActivate: [featureGuard('portfolio')],
        loadComponent: () => import('./features/portfolio/portfolio.component').then((module) => module.PortfolioComponent),
        title: 'Portfolio',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'stocks',
        canActivate: [featureGuard('stocks')],
        loadComponent: () => import('./features/stocks/stocks.component').then((module) => module.StocksComponent),
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'stock/:market/:symbol',
        loadComponent: () => import('./features/stock-page/stock-page.component').then((module) => module.StockPageComponent),
        title: 'Stock analysis',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'ipo',
        canActivate: [featureGuard('ipo')],
        loadComponent: () => import('./features/ipo/ipo.component').then((module) => module.IpoComponent),
        title: 'IPO Screen',
      },
      // /etfs/us and /etfs/india (the bare address opens the side last used). Loaded on demand to keep the initial bundle within its budget.
      ...marketRoutes('etfs', 'etfs', 'ETFs', () => import('./features/etf/etf.component').then((module) => module.EtfComponent)),
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'crypto',
        canActivate: [featureGuard('crypto')],
        loadComponent: () => import('./features/crypto/crypto.component').then((module) => module.CryptoComponent),
        title: 'Crypto',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'mutual-funds',
        canActivate: [featureGuard('mutual-funds')],
        loadComponent: () => import('./features/mutual-funds/mutual-funds.component').then((module) => module.MutualFundsComponent),
        title: 'Mutual Funds',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'compare',
        canActivate: [featureGuard('compare')],
        loadComponent: () => import('./features/compare/compare.component').then((module) => module.CompareComponent),
        title: 'Compare',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'notes',
        canActivate: [featureGuard('notes')],
        loadComponent: () => import('./features/notes/notes.component').then((module) => module.NotesComponent),
        title: 'Notes',
      },
      {
        // The bare address opens the watchlist last used in this session (US until one was chosen).
        path: 'watchlists',
        pathMatch: 'full',
        canActivate: [
          () => inject(Router).createUrlTree([rememberedMarket('watchlists') === 'INDIA' ? '/watchlists/india' : '/watchlists/us']),
        ],
        children: [],
      },
      {
        path: 'watchlists/us',
        loadComponent: loadWatchlists,
        data: { market: 'US' },
        title: 'US Watchlist',
        canActivate: [featureGuard('watchlist-us')],
      },
      {
        path: 'watchlists/india',
        loadComponent: loadWatchlists,
        data: { market: 'India' },
        title: 'India Watchlist',
        canActivate: [featureGuard('watchlist-india')],
      },
      // /sectors/us and /sectors/india (the bare address opens the side last used). Loaded on demand to keep the initial bundle within its budget.
      ...marketRoutes('sectors', 'sectors', 'Sectors', () =>
        import('./features/sectors/sectors.component').then((module) => module.SectorsComponent),
      ),
      {
        // After an admin's temporary password this is the only page that opens (authGuard) until the person chooses their own.
        path: 'set-password',
        loadComponent: () => import('./features/recovery/set-password.component').then((module) => module.SetPasswordComponent),
        title: 'Choose your password',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget (it brings Angular Forms).
        path: 'profile',
        loadComponent: () => import('./features/profile/profile.component').then((module) => module.ProfileComponent),
        title: 'Profile',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget (it brings Angular Forms).
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.component').then((module) => module.SettingsComponent),
        title: 'Settings',
      },
      {
        // Loaded on demand to keep the initial bundle within its budget.
        path: 'admin',
        loadComponent: () => import('./features/admin/admin.component').then((module) => module.AdminComponent),
        title: 'Admin',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/admins',
        loadComponent: () => import('./features/admin/admin-admins-page.component').then((module) => module.AdminAdminsPageComponent),
        title: 'Admin accounts',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/users',
        loadComponent: () => import('./features/admin/admin-users-page.component').then((module) => module.AdminUsersPageComponent),
        title: 'People and recovery',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/activity',
        loadComponent: () => import('./features/admin/admin-activity-page.component').then((module) => module.AdminActivityPageComponent),
        title: 'Sign-in activity',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/logs',
        loadComponent: () => import('./features/admin/admin-logs-page.component').then((module) => module.AdminLogsPageComponent),
        title: 'Logs and monitoring',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/site',
        loadComponent: () => import('./features/admin/admin-site-page.component').then((module) => module.AdminSitePageComponent),
        title: 'Website details',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/install',
        loadComponent: () => import('./features/admin/admin-install-page.component').then((module) => module.AdminInstallPageComponent),
        title: 'iPhone app',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/architecture',
        loadComponent: () =>
          import('./features/admin/admin-architecture-page.component').then((module) => module.AdminArchitecturePageComponent),
        title: 'Architecture',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/design',
        loadComponent: () => import('./features/admin/admin-design-page.component').then((module) => module.AdminDesignPageComponent),
        title: 'Design',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/features',
        loadComponent: () =>
          import('./features/admin/admin-feature-comparison-page.component').then((module) => module.AdminFeatureComparisonPageComponent),
        title: 'Feature comparison',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/endpoints',
        loadComponent: () => import('./features/admin/admin-endpoints-page.component').then((module) => module.AdminEndpointsPageComponent),
        title: 'Endpoints',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/status',
        loadComponent: () => import('./features/admin/admin-status-page.component').then((module) => module.AdminStatusPageComponent),
        title: 'System status',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/alerts',
        loadComponent: () => import('./features/admin/admin-alerts-page.component').then((module) => module.AdminAlertsPageComponent),
        title: 'Alerts',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/jobs',
        loadComponent: () => import('./features/admin/admin-jobs-page.component').then((module) => module.AdminJobsPageComponent),
        title: 'Scheduled jobs',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/metrics',
        loadComponent: () => import('./features/admin/admin-metrics-page.component').then((module) => module.AdminMetricsPageComponent),
        title: 'Metrics',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/ai-providers',
        loadComponent: () =>
          import('./features/admin/admin-ai-providers-page.component').then((module) => module.AdminAiProvidersPageComponent),
        title: 'AI providers',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/access',
        loadComponent: () => import('./features/admin/admin-access-page.component').then((module) => module.AdminAccessPageComponent),
        title: 'Page access by role',
        canActivate: [adminGuard],
      },
      {
        path: 'admin/links',
        loadComponent: () => import('./features/admin/admin-links-page.component').then((module) => module.AdminLinksPageComponent),
        title: 'Website links',
        canActivate: [adminGuard],
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
