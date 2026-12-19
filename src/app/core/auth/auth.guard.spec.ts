import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';
import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('authGuard', () => {
  function run(isSignedIn: boolean): boolean | UrlTree {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { ensureSignedIn: () => of(isSignedIn) } }],
    });
    let result: boolean | UrlTree = false;
    const answer = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)) as Observable<boolean | UrlTree>;
    answer.subscribe((value) => (result = value));
    return result;
  }

  it('lets a signed-in person through', () => {
    expect(run(true)).toBe(true);
  });

  it('sends anyone else to sign in', () => {
    const result = run(false);
    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
  });
});
