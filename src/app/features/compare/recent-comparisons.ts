import { Injectable, computed } from '@angular/core';
import { browserStore } from '../../shared/state/browser-store';
import { ComparePick } from './compare-source.service';

const KEPT = 10;

/** The last comparisons of the person, newest first, kept in this browser. */
@Injectable({ providedIn: 'root' })
export class RecentComparisons {
  private readonly store = browserStore<{ comparisons: ComparePick[][] }>('recent-comparisons', { comparisons: [] });

  readonly list = computed(() => this.store.value().comparisons);

  /** A comparison that only got one more item replaces the smaller one, so adding a third does not leave two entries. */
  remember(picks: readonly ComparePick[]): void {
    this.store.update(({ comparisons }) => ({
      comparisons: [[...picks], ...comparisons.filter((earlier) => !holdsAll(picks, earlier))].slice(0, KEPT),
    }));
  }
}

export function isSameComparison(first: readonly ComparePick[], second: readonly ComparePick[]): boolean {
  return first.length === second.length && holdsAll(first, second);
}

function holdsAll(picks: readonly ComparePick[], some: readonly ComparePick[]): boolean {
  return some.every((one) => picks.some((pick) => pick.kind === one.kind && pick.market === one.market && pick.id === one.id));
}
