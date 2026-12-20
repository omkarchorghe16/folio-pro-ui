import { Observable, Subject, catchError, concatMap, map, of } from 'rxjs';
import { apiErrorMessage } from '../../core/http/api-error';

/** One save waiting its turn. */
export interface QueuedSave {
  request: Observable<unknown>;
  /** Shown when the server gives no reason of its own. */
  failure: string;
}

/**
 * Saves one at a time, so the last move or star wins. The queue is not ended with the page: a change made just before
 * leaving is still saved.
 *
 * @param settled called after each save, with the reason when it failed and '' when it worked
 * @returns adds a save to the queue
 */
export function createSaveQueue<S extends QueuedSave>(settled: (save: S, failure: string) => void): (save: S) => void {
  const saves$ = new Subject<S>();
  saves$
    .pipe(
      concatMap((save) =>
        save.request.pipe(
          map(() => ({ save, failure: '' })),
          catchError((error: unknown) => of({ save, failure: apiErrorMessage(error, save.failure) })),
        ),
      ),
    )
    .subscribe(({ save, failure }) => settled(save, failure));
  return (save) => saves$.next(save);
}
