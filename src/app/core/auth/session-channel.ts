import { InjectionToken } from '@angular/core';
import { AuthSession } from './auth.models';

/**
 * What tabs of this app say to each other about the sign in. `request`: a new tab (opened from a link in an AI answer)
 * has no session and asks for one. `session`: a signed-in tab answers with a live access token, never the refresh
 * token. `signout`: the person signed out in one tab. `activity`: the person used one tab, so none of them is idle.
 */
export type SessionMessage =
  | { type: 'request' }
  | { type: 'session'; session: Pick<AuthSession, 'accessToken' | 'role' | 'accountId' | 'expiresAt'> }
  | { type: 'signout' }
  | { type: 'activity'; at: number };

/** The part of `BroadcastChannel` the app uses, so specs can replace it. */
export interface SessionChannel {
  post(message: SessionMessage): void;
  listen(handler: (message: SessionMessage) => void): void;
}

/** Same-origin tabs only: `BroadcastChannel` never leaves the browser and reaches nothing outside this origin. */
export const SESSION_CHANNEL = new InjectionToken<SessionChannel | null>('SESSION_CHANNEL', {
  providedIn: 'root',
  factory: () => {
    if (typeof BroadcastChannel === 'undefined') {
      return null;
    }
    const channel = new BroadcastChannel('folio-session');
    return {
      post: (message) => channel.postMessage(message),
      listen: (handler) => channel.addEventListener('message', (event) => handler(event.data as SessionMessage)),
    };
  },
});
