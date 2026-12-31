import { DestroyRef, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, concat, of, switchMap, tap } from 'rxjs';
import { withoutProviderNames } from '../../core/ai/ai-failure-text';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { toAnalysisAge } from '../sectors/analysis-age';
import { ComparePick, CompareSourceService, SideAnalysis, SideFigures } from './compare-source.service';

interface Action {
  pick: ComparePick;
  call: Observable<SideAnalysis>;
  fallback: string;
}

/** One half of the Compare page: what was picked, its saved figures and its AI analysis. A new pick replaces everything. */
export class CompareSide {
  readonly pick = signal<ComparePick | null>(null);
  readonly figures = signal<SideFigures | null>(null);
  readonly figuresError = signal('');
  readonly analysis = signal<SideAnalysis | null>(null);
  readonly error = signal('');
  /** True from the click until the backend has answered the request. */
  readonly requesting = signal(false);

  readonly isWriting = computed(() => !!this.analysis()?.isWriting);
  readonly busy = computed(() => this.requesting() || this.isWriting());
  readonly age = computed(() => toAnalysisAge(this.analysis()?.written?.generatedAt));
  /** True once it is known that nothing is saved and nothing is on its way. */
  readonly isMissing = computed(() => !!this.analysis() && !this.analysis()!.written && !this.busy());

  /** Null stops following whatever was picked before. */
  private readonly picks$ = new Subject<ComparePick | null>();
  /** A new action replaces the one being followed. */
  private readonly actions$ = new Subject<Action | null>();

  constructor(
    /** "First" or "Second", as the labels of this half say. */
    readonly name: string,
    private readonly source: CompareSourceService,
    destroyRef: DestroyRef,
  ) {
    this.picks$
      .pipe(
        switchMap((pick) => (pick ? this.loadFigures(pick) : EMPTY)),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((figures) => this.figures.set(figures));
    this.actions$
      .pipe(
        switchMap((action) => (action ? this.run(action) : EMPTY)),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe();
  }

  choose(pick: ComparePick | null): void {
    this.pick.set(pick);
    this.figures.set(null);
    this.figuresError.set('');
    this.analysis.set(null);
    this.error.set('');
    this.requesting.set(false);
    this.picks$.next(pick);
    if (pick) {
      this.load();
    } else {
      this.actions$.next(null);
    }
  }

  /** Reads what is saved; never calls an AI provider. */
  load(): void {
    const pick = this.pick();
    if (pick) {
      this.actions$.next({ pick, call: this.source.saved(pick), fallback: 'The analysis could not be loaded.' });
    }
  }

  /** Shows what is saved by now; only when that is nothing is an AI asked, which uses its quota and saves the answer. */
  fetchAi(): void {
    const pick = this.pick();
    if (pick) {
      this.requesting.set(true);
      this.actions$.next({
        pick,
        call: this.source.savedOrNew(pick, this.figures()),
        fallback: 'The analysis could not be fetched.',
      });
    }
  }

  private loadFigures(pick: ComparePick): Observable<SideFigures> {
    return this.source.figures(pick).pipe(
      catchError(() => {
        this.figuresError.set('The latest figures could not be loaded.');
        return EMPTY;
      }),
    );
  }

  private run({ pick, call, fallback }: Action): Observable<unknown> {
    this.error.set('');
    return call.pipe(
      switchMap((state) => (state.isWriting ? concat(of(state), this.source.follow(pick)) : of(state))),
      tap((state) => {
        this.requesting.set(false);
        this.analysis.set(state);
      }),
      catchError((failure: unknown) => {
        this.requesting.set(false);
        this.error.set(withoutProviderNames(researchErrorMessage(failure, fallback)));
        return EMPTY;
      }),
    );
  }
}
