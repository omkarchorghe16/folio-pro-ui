import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, forkJoin, map, of, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../core/http/api-error';
import { MfAmc, MfCategory, MfFundRow, MfGroups, MfPreferences } from '../../core/mutual-funds/mutual-fund.models';
import { MutualFundPreferencesService } from '../../core/mutual-funds/mutual-fund-preferences.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { QueuedSave, createSaveQueue } from '../../shared/state/save-queue';
import { moveKey } from '../../shared/utils/list-order';
import { allCategoryKeys, inSavedOrder, viewGroups } from './mf-view';

interface MfSave extends QueuedSave {
  /** Undoes the change shown; without it the saved favorites and order are loaded again. */
  undo?: () => void;
  /** Runs after a successful save. */
  after?: () => void;
}

const EMPTY_PREFERENCES: MfPreferences = { favoriteFunds: [], favoriteCategories: [], categoryOrder: [], fundOrders: {} };
/** Funds of one category in the side list; the main table pages through any number. */
const SIDE_LIST_SIZE = 500;
/** Funds the side list shows for a search; the total says when there are more. */
const SEARCH_SIZE = 50;
/** Pause after the last key before the search runs. */
const SEARCH_DELAY_MS = 300;

/**
 * The Mutual Funds page's catalog (folio-market-feed-svc) with the user's favorites and order
 * (folio-portfolio-api). Changes show at once and are saved one at a time. One instance per page.
 */
@Injectable()
export class MfStore {
  readonly groups = signal<MfGroups | null>(null);
  readonly preferences = signal<MfPreferences>(EMPTY_PREFERENCES);
  readonly amcs = signal<MfAmc[]>([]);
  readonly favoriteFunds = signal<MfFundRow[]>([]);
  /** Funds of each opened category, largest first as loaded; shown in the user's order. */
  private readonly loadedFunds = signal<Readonly<Record<string, MfFundRow[]>>>({});
  readonly categoryErrors = signal<Readonly<Record<string, string>>>({});
  /** Funds whose name or fund house holds the text typed in the find box, largest first. */
  readonly searchResults = signal<MfFundRow[]>([]);
  /** How many funds match in all, possibly more than `searchResults` holds. */
  readonly searchTotal = signal(0);
  readonly isSearching = signal(false);
  readonly searchError = signal('');
  private readonly searchText = new Subject<string>();
  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');
  /** Read out after a move. */
  readonly announcement = signal('');

  readonly categoryByKey = computed(
    () => new Map((this.groups()?.groups ?? []).flatMap((group) => group.categories).map((category) => [category.key, category])),
  );
  readonly favoriteCategories = computed(() => this.preferences().favoriteCategories.flatMap((key) => this.categoryByKey().get(key) ?? []));
  readonly favoriteFundSet = computed<ReadonlySet<string>>(() => new Set(this.preferences().favoriteFunds));
  private readonly favoriteCategorySet = computed<ReadonlySet<string>>(() => new Set(this.preferences().favoriteCategories));
  /** Every type and category in the user's order; rows are only moved while this is what the list shows. */
  /** The categories of the funds the search found, so their types and categories stay in the list. */
  readonly searchCategoryKeys = computed<ReadonlySet<string>>(() => new Set(this.searchResults().map((fund) => fund.categoryKey)));
  private readonly orderedViews = computed(() => viewGroups(this.groups()?.groups ?? [], this.preferences().categoryOrder, ''));

  private readonly catalogService = inject(MutualFundService);
  private readonly preferencesService = inject(MutualFundPreferencesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queueSave = createSaveQueue<MfSave>((save, failure) => this.settle(save, failure));

  constructor() {
    this.searchText
      .pipe(
        debounceTime(SEARCH_DELAY_MS),
        switchMap((text) =>
          text
            ? this.catalogService.findFunds({ q: text, sort: 'AUM', size: SEARCH_SIZE }).pipe(
                map((page) => ({ page, failed: '' })),
                catchError((error: unknown) => of({ page: null, failed: researchErrorMessage(error, 'The funds could not be searched.') })),
              )
            : of(null),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((answer) => {
        this.isSearching.set(false);
        this.searchError.set(answer?.failed ?? '');
        this.searchResults.set(answer?.page?.funds ?? []);
        this.searchTotal.set(answer?.page?.total ?? 0);
      });
  }

  /** Finds funds by name or fund house for the find box, a moment after the last key; blank text clears the results. */
  search(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) {
      this.searchResults.set([]);
      this.searchTotal.set(0);
      this.searchError.set('');
    }
    this.isSearching.set(!!trimmed);
    this.searchText.next(trimmed);
  }

  /**
   * Loads the catalog (8082) and the user's favorites and order (8081); either can fail on its own.
   *
   * @param openCategories the categories whose funds the side list shows, read once the catalog is there
   */
  load(openCategories: () => Iterable<string>): void {
    this.loadError.set('');
    this.loadedFunds.set({});
    this.categoryErrors.set({});
    forkJoin({
      groups: this.catalogService.getGroups().pipe(
        catchError((error: unknown) => {
          this.loadError.set(researchErrorMessage(error, 'The mutual fund categories could not be loaded.'));
          return of(null);
        }),
      ),
      amcs: this.catalogService.getAmcs().pipe(catchError(() => of<MfAmc[]>([]))),
      preferences: this.preferencesService.getPreferences().pipe(
        catchError((error: unknown) => {
          this.saveError.set(apiErrorMessage(error, 'Your favorites and order could not be loaded.'));
          return of(EMPTY_PREFERENCES);
        }),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ groups, amcs, preferences }) => {
        this.isLoading.set(false);
        this.groups.set(groups);
        this.amcs.set(amcs);
        this.preferences.set(preferences);
        this.loadFavoriteFunds();
        for (const key of openCategories()) {
          this.loadFunds(key);
        }
      });
  }

  /** Loads a category's funds for the side list, once. */
  loadFunds(categoryKey: string): void {
    if (this.loadedFunds()[categoryKey]) {
      return;
    }
    this.catalogService
      .findFunds({ category: categoryKey, sort: 'AUM', size: SIDE_LIST_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => this.loadedFunds.update((all) => ({ ...all, [categoryKey]: page.funds })),
        error: (error: unknown) =>
          this.categoryErrors.update((all) => ({
            ...all,
            [categoryKey]: researchErrorMessage(error, 'The funds could not be loaded.'),
          })),
      });
  }

  fundsOf(categoryKey: string): MfFundRow[] {
    return inSavedOrder(this.loadedFunds()[categoryKey] ?? [], (fund) => fund.schemeCode, this.preferences().fundOrders[categoryKey]);
  }

  categoryKeysOf(groupName: string): string[] {
    return (
      this.orderedViews()
        .find((view) => view.group.name === groupName)
        ?.categories.map((category) => category.key) ?? []
    );
  }

  isFavoriteFund(code: string): boolean {
    return this.favoriteFundSet().has(code);
  }

  isFavoriteCategory(key: string): boolean {
    return this.favoriteCategorySet().has(key);
  }

  // ---- favorites -----------------------------------------------------------------------------------------

  /** Changes the star at once and puts it back, with the reason, if saving fails. */
  toggleFundFavorite(schemeCode: string): void {
    const isFavorite = !this.isFavoriteFund(schemeCode);
    this.saveError.set('');
    this.markFund(schemeCode, isFavorite);
    this.queueSave({
      request: this.preferencesService.setFundFavorite(schemeCode, isFavorite),
      failure: 'The favorite could not be saved.',
      undo: () => this.markFund(schemeCode, !isFavorite),
      after: () => this.loadFavoriteFunds(),
    });
  }

  toggleCategoryFavorite(category: MfCategory): void {
    const isFavorite = !this.isFavoriteCategory(category.key);
    this.saveError.set('');
    this.markCategory(category.key, isFavorite);
    this.queueSave({
      request: this.preferencesService.setCategoryFavorite(category.key, isFavorite),
      failure: `The favorite category ${category.name} could not be saved.`,
      undo: () => this.markCategory(category.key, !isFavorite),
    });
  }

  // ---- order ---------------------------------------------------------------------------------------------

  /** Moves a category within its type; the other types keep their order. */
  moveCategory(groupName: string, key: string, place: number): void {
    const moved = moveKey(this.categoryKeysOf(groupName), key, place);
    const order = this.orderedViews().flatMap((view) =>
      view.group.name === groupName ? moved : view.categories.map((category) => category.key),
    );
    this.preferences.update((prefs) => ({ ...prefs, categoryOrder: order }));
  }

  moveFund(categoryKey: string, code: string, place: number): void {
    const moved = moveKey(
      this.fundsOf(categoryKey).map((fund) => fund.schemeCode),
      code,
      place,
    );
    this.preferences.update((prefs) => ({ ...prefs, fundOrders: { ...prefs.fundOrders, [categoryKey]: moved } }));
  }

  saveCategoryOrder(groupName: string, category: MfCategory): void {
    const keys = this.categoryKeysOf(groupName);
    this.announcement.set(`${category.name} moved to position ${keys.indexOf(category.key) + 1} of ${keys.length}.`);
    this.saveError.set('');
    this.queueSave({
      request: this.preferencesService.saveCategoryOrder(allCategoryKeys(this.orderedViews())),
      failure: 'The order of the categories could not be saved.',
    });
  }

  saveFundOrder(category: MfCategory, fund: MfFundRow): void {
    const codes = this.fundsOf(category.key).map((other) => other.schemeCode);
    this.announcement.set(`${fund.name} moved to position ${codes.indexOf(fund.schemeCode) + 1} of ${codes.length}.`);
    this.saveError.set('');
    this.queueSave({
      request: this.preferencesService.saveFundOrder(category.key, codes),
      failure: `The order of the funds in ${category.name} could not be saved.`,
    });
  }

  private settle(save: MfSave, failure: string): void {
    if (!failure) {
      save.after?.();
      return;
    }
    this.saveError.set(failure);
    if (save.undo) {
      save.undo();
    } else {
      this.reloadPreferences();
    }
  }

  private reloadPreferences(): void {
    this.preferencesService
      .getPreferences()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (preferences) => this.preferences.set(preferences), error: () => undefined });
  }

  /** Names of the favorite funds, for the list on top and the landing view. */
  private loadFavoriteFunds(): void {
    const codes = this.preferences().favoriteFunds;
    if (!codes.length) {
      this.favoriteFunds.set([]);
      return;
    }
    this.catalogService
      .findFunds({ codes, sort: 'NAME', ascending: true, size: codes.length })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (page) => this.favoriteFunds.set(page.funds), error: () => this.favoriteFunds.set([]) });
  }

  private markFund(code: string, favorite: boolean): void {
    this.preferences.update((prefs) => ({
      ...prefs,
      favoriteFunds: favorite
        ? [...prefs.favoriteFunds.filter((other) => other !== code), code]
        : prefs.favoriteFunds.filter((other) => other !== code),
    }));
    if (!favorite) {
      this.favoriteFunds.update((rows) => rows.filter((row) => row.schemeCode !== code));
    }
  }

  private markCategory(key: string, favorite: boolean): void {
    this.preferences.update((prefs) => ({
      ...prefs,
      favoriteCategories: favorite
        ? [...prefs.favoriteCategories.filter((other) => other !== key), key]
        : prefs.favoriteCategories.filter((other) => other !== key),
    }));
  }
}
