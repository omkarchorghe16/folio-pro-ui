import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { accountsErrorMessage, fieldErrors } from './accounts-error';

const failure = (status: number, error: unknown = null, headers = new HttpHeaders()) => new HttpErrorResponse({ status, error, headers });

describe('accounts errors', () => {
  it('reads the field messages of a 400 and a 409 only', () => {
    expect(fieldErrors(failure(400, { details: { email: 'bad' } }))).toEqual({ email: 'bad' });
    expect(fieldErrors(failure(409, { details: { email: 'taken' } }))).toEqual({ email: 'taken' });
    expect(fieldErrors(failure(500, { details: { email: 'x' } }))).toEqual({});
    expect(fieldErrors(failure(400, null))).toEqual({});
    expect(fieldErrors(new Error('x'))).toEqual({});
  });

  it('shows the service message for a refused request', () => {
    expect(accountsErrorMessage(failure(401, { message: 'Email or password is not correct' }), 'Sign in failed.')).toBe(
      'Email or password is not correct',
    );
  });

  it('reads the standard problem text when there is no message member', () => {
    expect(accountsErrorMessage(failure(409, { detail: 'An account with this email already exists' }), 'x')).toBe(
      'An account with this email already exists',
    );
  });

  it('falls back for a server failure or an unknown error', () => {
    expect(accountsErrorMessage(failure(500, { message: 'boom' }), 'Sign in failed.')).toBe('Sign in failed.');
    expect(accountsErrorMessage(failure(400, null), 'Sign in failed.')).toBe('Sign in failed.');
    expect(accountsErrorMessage('x', 'Sign in failed.')).toBe('Sign in failed.');
  });

  it('says the service is not reachable', () => {
    expect(accountsErrorMessage(failure(0), 'Sign in failed.')).toContain('not reachable');
    expect(accountsErrorMessage(failure(502), 'Sign in failed.')).toContain('not reachable');
  });

  it('shows the wait the service wrote for a 429, and works out its own from Retry-After without one', () => {
    expect(accountsErrorMessage(failure(429, { detail: 'Too many requests. Try again in 9 seconds.' }), 'x')).toBe(
      'Too many requests. Try again in 9 seconds.',
    );
  });

  it('tells how long to wait after too many attempts', () => {
    const headers = new HttpHeaders({ 'Retry-After': '600' });
    expect(accountsErrorMessage(failure(429, null, headers), 'x')).toBe('Too many failed attempts. Try again in 10 minute(s).');
    expect(accountsErrorMessage(failure(429), 'x')).toBe('Too many failed attempts.');
  });
});
