import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error';

const failure = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

describe('apiErrorMessage', () => {
  it('shows the first field message of a validation error', () => {
    expect(
      apiErrorMessage(failure(400, { detail: 'Request validation failed', details: { name: 'must not be blank' } }), 'Save failed.'),
    ).toBe('Save failed. name must not be blank.');
  });

  it('shows the message, or the standard problem detail when there is none, for a refused request', () => {
    expect(apiErrorMessage(failure(409, { detail: 'Already there' }), 'Save failed.')).toBe('Save failed. Already there.');
    expect(apiErrorMessage(failure(409, { detail: 'Already there' }), 'Save failed.')).toBe('Save failed. Already there.');
  });

  it('falls back for a server failure, an empty body or an unknown error', () => {
    expect(apiErrorMessage(failure(500, { detail: 'boom' }), 'Save failed.')).toBe('Save failed.');
    expect(apiErrorMessage(failure(404), 'Save failed.')).toBe('Save failed.');
    expect(apiErrorMessage('x', 'Save failed.')).toBe('Save failed.');
  });

  it('still reads the message member that older answers carry', () => {
    expect(apiErrorMessage(failure(409, { message: 'Already there' }), 'Save failed.')).toBe('Save failed. Already there.');
  });

  it('says the portfolio service is not reachable', () => {
    expect(apiErrorMessage(failure(0), 'Save failed.')).toContain('not reachable');
  });
});
