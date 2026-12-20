import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { FeatureFlagsService } from './feature-flags.service';

/** Sends a visitor of a page that the admin switched off to the dashboard (or Profile when that is off too). */
export function featureGuard(key: string): CanActivateFn {
  return () => {
    const router = inject(Router);
    const features = inject(FeatureFlagsService);
    return features
      .ensureFresh()
      .pipe(map(() => features.isEnabled(key) || router.createUrlTree([features.isEnabled('dashboard') ? '/dashboard' : '/profile'])));
  };
}
