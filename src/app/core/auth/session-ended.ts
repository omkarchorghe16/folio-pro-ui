import { Router } from '@angular/router';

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

/** Opens Sign in with the reason, so that the page can say why. */
export function goToSignIn(router: Router, reason: SessionEndReason): void {
  void router.navigate(['/login'], { queryParams: { reason } });
}
