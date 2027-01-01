import { Observable, map, race, shareReplay, take, timer } from 'rxjs';

/**
 * Waits for the source, but no longer than this. The source goes on by itself when the time is up, so its answer still
 * counts once it comes.
 */
export function waitAtMost(source: Observable<unknown>, milliseconds: number): Observable<void> {
  const running = source.pipe(shareReplay(1));
  running.subscribe({ error: () => undefined });
  return race(running.pipe(take(1)), timer(milliseconds)).pipe(map(() => undefined));
}
