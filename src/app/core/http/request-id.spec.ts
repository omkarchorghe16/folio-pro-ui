import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { referenceNote, rememberRequestId } from './request-id';

describe('request ID in a message', () => {
  const failure = (status: number, id?: string) =>
    new HttpErrorResponse({ status, headers: new HttpHeaders(id ? { 'X-Request-ID': id } : {}) });

  it('names the reference of a server failure, for the logs', () => {
    const error = failure(500, 'f3a91c');
    rememberRequestId(error);
    expect(referenceNote(error)).toBe(' Reference: f3a91c.');
  });

  it('adds nothing for a refusal, a missing ID or a failure that was never remembered', () => {
    const refused = failure(404, 'abc');
    rememberRequestId(refused);
    expect(referenceNote(refused)).toBe('');
    const noId = failure(500);
    rememberRequestId(noId);
    expect(referenceNote(noId)).toBe('');
    expect(referenceNote(failure(500, 'zzz'))).toBe('');
    expect(referenceNote('not an error')).toBe('');
  });
});
