import { inject } from '@angular/core';
import { ActivatedRoute, CanActivateFn, Route, Router } from '@angular/router';
import { map } from 'rxjs';
import { PreferencesService, marketOf } from '../preferences/preferences.service';
import { lastMarket } from '../../shared/state/market-memory';
import { FeatureFlagsService } from './feature-flags.service';
import { featureGuard } from './feature.guard';

export type RouteMarket = 'US' | 'INDIA';

/**
 * The two addresses of a page that has a US and an India side (`/sectors/us`, `/sectors/india`) and the bare address, which
 * opens the side last used in this session, else the Settings default, else the one the person's role may use. Each side is
 * its own route, so the page is created again when the person moves from one to the other and the address is the
 * market: back, forward, bookmarks and reloads all keep it.
 */
export function marketRoutes(path: string, key: string, title: string, loadComponent: NonNullable<Route['loadComponent']>): Route[] {
  const side = (market: RouteMarket): Route => ({
    path: `${path}/${market.toLowerCase()}`,
    loadComponent,
    data: { market },
    title: `${title} · ${market === 'US' ? 'US' : 'India'}`,
    canActivate: [featureGuard(key), marketGuard(path, key, market)],
  });
  return [
    { path, pathMatch: 'full', canActivate: [featureGuard(key), openLastMarket(path, key)], children: [] },
    side('US'),
    side('INDIA'),
  ];
}

/** The market the route fixes, or null for a page opened without one (as the specs do). */
export function routeMarket(route: ActivatedRoute): RouteMarket | null {
  const market = route.snapshot?.data?.['market'];
  return market === 'US' || market === 'INDIA' ? market : null;
}

/** Sends a person whose role may not use this market to the other one, or to the dashboard when neither is allowed. */
function marketGuard(path: string, key: string, market: RouteMarket): CanActivateFn {
  return () => {
    const router = inject(Router);
    const features = inject(FeatureFlagsService);
    return features.ensureFresh().pipe(
      map(() => {
        if (features.allowsMarket(key, market)) {
          return true;
        }
        const other = features.enabledMarkets(key)[0];
        return router.createUrlTree([other ? `/${path}/${other.toLowerCase()}` : '/dashboard']);
      }),
    );
  };
}

function openLastMarket(path: string, key: string): CanActivateFn {
  return () => {
    const router = inject(Router);
    const features = inject(FeatureFlagsService);
    const preferences = inject(PreferencesService);
    return features.ensureFresh().pipe(
      map(() => {
        const preferred = lastMarket<RouteMarket>(path, marketOf(preferences.preferences(), 'INDIA'), 'INDIA');
        const market = features.pickMarket<RouteMarket>(key, preferred, ['US', 'INDIA']);
        return router.createUrlTree([`/${path}/${market.toLowerCase()}`]);
      }),
    );
  };
}
