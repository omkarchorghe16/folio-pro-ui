import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { rememberPage } from './return-page';

/** Why a person was sent back to Sign in without asking: the sign in ran out or was ended, or the page was left idle. */
export type SessionEndReason = 'expired' | 'idle';

/** What the Sign in page tells a person who was sent back, so that it is never a silent redirect. */
export const SESSION_END_NOTICES: Record<SessionEndReason, string> = {
  expired: 'Your session has ended. Sign in again to continue.',
  idle: 'You were signed out because the page was left idle for a while. Sign in again to continue.',
};

/** The notice for the `reason` of the Sign in address, or an empty text for any other value. */
export function sessionEndNotice(reason: string | null): string {
  return reason === 'expired' || reason === 'idle' ? SESSION_END_NOTICES[reason] : '';
}

/** Opens Sign in with the reason, so that the page can say why, and keeps the page that was open or being opened. */
export function goToSignIn(router: Router, reason: SessionEndReason): void {
  rememberPage(router.currentNavigation()?.extractedUrl?.toString() ?? router.url);
  void router.navigate(['/login'], { queryParams: { reason } });
}

/**
 * Leaves a page that needs a signed-in person when nobody is signed in any more, whatever ended the session. Call it only
 * then. Open pages (About, Sign in) stay, and a navigation that is already under way is not disturbed: its guard decides.
 */
export function leaveEndedPage(router: Router): void {
  if (router.currentNavigation()) {
    return;
  }
  for (let route: ActivatedRouteSnapshot | null = router.routerState.snapshot.root; route; route = route.firstChild) {
    // Every page behind the sign in stands under the one route with authGuard (app.routes.ts).
    if (route.routeConfig?.canActivateChild?.length) {
      goToSignIn(router, 'expired');
      return;
    }
  }
}
