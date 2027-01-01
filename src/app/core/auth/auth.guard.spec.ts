import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';
import { adminGuard, authGuard } from './auth.guard';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { PreferencesService } from '../preferences/preferences.service';
import { AuthService } from './auth.service';

describe('authGuard', () => {
  const ensureFresh = vi.fn().mockReturnValue(of(undefined));
  const ensureLoaded = vi.fn().mockReturnValue(of(undefined));

  function run(isSignedIn: boolean, mustChangePassword = false, url = '/dashboard', hadSession = isSignedIn): boolean | UrlTree {
    ensureFresh.mockClear();
    ensureLoaded.mockClear();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { isSignedIn: () => hadSession, ensureSignedIn: () => of(isSignedIn), mustChangePassword: () => mustChangePassword },
        },
        { provide: FeatureFlagsService, useValue: { ensureFresh } },
        { provide: PreferencesService, useValue: { ensureLoaded } },
      ],
    });
    let result: boolean | UrlTree = false;
    const answer = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as Observable<boolean | UrlTree>;
    answer.subscribe((value) => (result = value));
    return result;
  }

  it('lets a signed-in person through', () => {
    expect(run(true)).toBe(true);
    expect(ensureFresh).toHaveBeenCalledOnce();
    expect(ensureLoaded).toHaveBeenCalledOnce();
  });

  it('sends a person with a temporary password to choose their own, and lets that page open', () => {
    const result = run(true, true, '/dashboard');
    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/set-password');
    TestBed.resetTestingModule();
    expect(run(true, true, '/set-password')).toBe(true);
  });

  it('sends anyone else to sign in', () => {
    const result = run(false);
    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
    expect(ensureFresh).not.toHaveBeenCalled();
    expect(ensureLoaded).not.toHaveBeenCalled();
  });

  it('tells a person whose session has just run out why they are at sign in', () => {
    const result = run(false, false, '/dashboard', true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login?reason=expired');
  });
});

describe('adminGuard', () => {
  function run(isSignedIn: boolean, isAdmin: boolean): string | true {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isSignedIn: () => isSignedIn, ensureSignedIn: () => of(isSignedIn), isAdmin: () => isAdmin } },
      ],
    });
    let result: boolean | UrlTree = false as boolean | UrlTree;
    (
      TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)) as Observable<
        boolean | UrlTree
      >
    ).subscribe((value) => (result = value));
    return typeof result === 'boolean' ? true : TestBed.inject(Router).serializeUrl(result);
  }

  it('lets the admin through', () => expect(run(true, true)).toBe(true));
  it('sends a person to the dashboard', () => expect(run(true, false)).toBe('/dashboard'));
  it('sends a signed-out visitor to sign in', () => expect(run(false, false)).toBe('/login'));
});
