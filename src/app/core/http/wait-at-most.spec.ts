import { Subject, of, throwError } from 'rxjs';
import { waitAtMost } from './wait-at-most';

describe('waitAtMost', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('goes on with the answer', () => {
    const next = vi.fn();
    waitAtMost(of(1), 1000).subscribe(next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('goes on without the answer when it takes too long, and leaves the source running', () => {
    const source = new Subject<number>();
    const next = vi.fn();
    waitAtMost(source, 1000).subscribe(next);
    vi.advanceTimersByTime(999);
    expect(next).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(next).toHaveBeenCalledOnce();
    expect(source.observed).toBe(true);
  });

  it('passes a failure on', () => {
    const error = vi.fn();
    waitAtMost(
      throwError(() => new Error('x')),
      1000,
    ).subscribe({ error });
    expect(error).toHaveBeenCalledOnce();
  });
});
