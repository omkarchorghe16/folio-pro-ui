import { HttpErrorResponse } from '@angular/common/http';
import { problemText } from './problem-text';

describe('problemText', () => {
  it('reads the detail of a problem, then the message', () => {
    expect(problemText(new HttpErrorResponse({ status: 429, error: { detail: 'Try again in 9 seconds.', message: 'x' } }))).toBe(
      'Try again in 9 seconds.',
    );
    expect(problemText(new HttpErrorResponse({ status: 429, error: { message: 'Slow down.' } }))).toBe('Slow down.');
  });

  it('is undefined without a text', () => {
    expect(problemText(new HttpErrorResponse({ status: 429 }))).toBeUndefined();
    expect(problemText(new HttpErrorResponse({ status: 429, error: 'plain text' }))).toBeUndefined();
    expect(problemText(new HttpErrorResponse({ status: 429, error: { detail: '' } }))).toBeUndefined();
    expect(problemText('x')).toBeUndefined();
    expect(problemText(null)).toBeUndefined();
  });
});
