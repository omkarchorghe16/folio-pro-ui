/** A short, readable name for a browser's User-Agent text, such as "Chrome on macOS". Unknown text shows as "Unknown device". */
export function deviceLabel(userAgent: string | null): string {
  if (!userAgent) {
    return 'Unknown device';
  }
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Firefox\//.test(userAgent)
      ? 'Firefox'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : null;
  const system = /iPhone|iPad/.test(userAgent)
    ? 'iOS'
    : /Android/.test(userAgent)
      ? 'Android'
      : /Windows/.test(userAgent)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : null;
  if (browser && system) {
    return `${browser} on ${system}`;
  }
  return browser ?? system ?? userAgent.slice(0, 40);
}

/** What the activity log's event names mean to a person. */
export const ACTIVITY_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: 'Signed in',
  LOGIN_FAILED: 'Failed sign-in attempt',
  LOGIN_BLOCKED: 'Sign-in blocked (too many wrong passwords)',
  LOGOUT: 'Signed out',
  SESSION_ENDED: 'Sign-in ended',
  PASSWORD_CHANGED: 'Password changed',
  PASSWORD_CHANGE_FAILED: 'Password change failed',
  PROFILE_UPDATED: 'Profile updated',
  ACCOUNT_DELETED: 'Account deleted',
  PASSWORD_RESET_REQUESTED: 'Password reset link asked for',
  PASSWORD_RESET: 'Password reset',
  PASSWORD_RESET_BY_ADMIN: 'Temporary password given by an admin',
  ACCOUNT_UNLOCKED: 'Sign-in unlocked by an admin',
  RECOVERY_CODE_CREATED: 'New recovery code made',
  EMAIL_CHANGE_REQUESTED: 'Email change asked for',
  EMAIL_CHANGED: 'Email changed',
};
