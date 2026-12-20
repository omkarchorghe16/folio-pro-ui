/** For specs: stores a session of the given role before the component is created, as a sign in would. */
export function signInAs(role: 'ADMIN' | 'USER'): void {
  sessionStorage.setItem(
    'folio-session',
    JSON.stringify({
      accessToken: 'test',
      refreshToken: null,
      role,
      expiresAt: Date.now() + 3_600_000,
    }),
  );
}
