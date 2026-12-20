import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ActivatedRouteSnapshot, CanActivateFn, Route, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, isObservable, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PreferencesService } from '../preferences/preferences.service';
import { FeatureFlagsService } from './feature-flags.service';
import { marketRoutes, routeMarket } from './market-routes';

const routes = marketRoutes('sectors', 'sectors', 'Sectors', async () => class Page {});

async function run(guard: CanActivateFn): Promise<boolean | UrlTree> {
  const result = runInInjectionContext(TestBed.inject(EnvironmentInjector), () =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
  return firstValueFrom(isObservable(result) ? result : of(result)) as Promise<boolean | UrlTree>;
}

function allowing(markets: ('US' | 'INDIA')[]): void {
  const features = TestBed.inject(FeatureFlagsService);
  features.ensureFresh = () => of(undefined) as never;
  features.isMarketEnabled = (_key, market) => markets.includes(market);
  features.isEnabled = () => markets.length > 0;
}

const url = (tree: boolean | UrlTree) => (tree as UrlTree).toString();
const guards = (route: Route) => route.canActivate as CanActivateFn[];

describe('marketRoutes', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });
  afterEach(() => sessionStorage.clear());

  it('has a bare address and one address for each market, each fixing its market', () => {
    expect(routes.map((route) => route.path)).toEqual(['sectors', 'sectors/us', 'sectors/india']);
    expect(routes[1].data).toEqual({ market: 'US' });
    expect(routes[2].data).toEqual({ market: 'INDIA' });
    expect(routes[2].title).toBe('Sectors · India');
  });

  it('opens the market last used from the bare address, else the Settings default', async () => {
    allowing(['US', 'INDIA']);
    TestBed.inject(PreferencesService).preferences.set({ defaultMarket: 'US' } as never);
    expect(url(await run(guards(routes[0])[1]))).toBe('/sectors/us');

    sessionStorage.setItem('folio-market:sectors', 'INDIA');
    expect(url(await run(guards(routes[0])[1]))).toBe('/sectors/india');
  });

  it('opens the only market the role may use from the bare address', async () => {
    allowing(['US']);
    sessionStorage.setItem('folio-market:sectors', 'INDIA');
    expect(url(await run(guards(routes[0])[1]))).toBe('/sectors/us');
  });

  it('lets a person in on a market the role may use, and sends the rest to the other market or the dashboard', async () => {
    allowing(['US', 'INDIA']);
    expect(await run(guards(routes[2])[1])).toBe(true);
    allowing(['US']);
    expect(url(await run(guards(routes[2])[1]))).toBe('/sectors/us');
    allowing([]);
    expect(url(await run(guards(routes[1])[1]))).toBe('/dashboard');
  });

  it('reads the market from the route, or null when it names none', () => {
    const route = (data: object) => ({ snapshot: { data } }) as unknown as ActivatedRoute;
    expect(routeMarket(route({ market: 'INDIA' }))).toBe('INDIA');
    expect(routeMarket(route({ market: 'US' }))).toBe('US');
    expect(routeMarket(route({}))).toBeNull();
    expect(routeMarket(route({ market: 'India' }))).toBeNull();
  });
});
