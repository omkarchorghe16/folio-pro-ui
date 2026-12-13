import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, concatMap, forkJoin, map, of } from 'rxjs';
import {
  MfAmc, MfCategory, MfFundDetail, MfFundRow, MfGroups, MfPreferences,
} from '../../core/mutual-funds/mutual-fund.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { MutualFundPreferencesService } from '../../core/mutual-funds/mutual-fund-preferences.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { moveKey, placeForKey } from '../../shared/utils/list-order';
import { startPointerDrag } from '../../shared/utils/row-drag';
import { MfAnalysisComponent } from './mf-analysis.component';
import { MfFundDetailComponent } from './mf-fund-detail.component';
import { MfFundTableComponent } from './mf-fund-table.component';
import { MfLandingComponent } from './mf-landing.component';
import { MfSyncStatusComponent } from './mf-sync-status.component';
import { GroupView, allCategoryKeys, crore, inSavedOrder, viewGroups } from './mf-view';

/** What the main area shows. */
type MainView =
  | { kind: 'landing' }
  | { kind: 'category'; key: string }
  | { kind: 'amc'; code: string; name: string }
  | { kind: 'fund'; code: string };

/** One save waiting its turn: favorites and orders are saved one at a time, so the last move wins. */
interface QueuedSave {
  request: Observable<unknown>;
  failure: string;
  /** Undoes the change shown; without it the saved favorites and order are loaded again. */
  undo?: () => void;
  /** Runs after a successful save. */
  after?: () => void;
}

const EMPTY_PREFERENCES: MfPreferences = { favoriteFunds: [], favoriteCategories: [], categoryOrder: [], fundOrders: {} };
/** Funds of one category in the side list; the main table pages through any number. */
const SIDE_LIST_SIZE = 500;

function toggled(keys: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(keys);
  if (!next.delete(key)) {
    next.add(key);
  }
  return next;
}

/**
 * Mutual Funds page (India): every fund Groww lists, grouped by type (Equity, Debt, Hybrid…) and category, with the
 * largest funds and fund houses, each fund's details and AI analyses of a category or a fund. The catalog comes from
 * folio-market-feed-svc's own tables (a background sync fills them from Groww); favorites and order are saved per user
 * by folio-portfolio-api. Styles: _sectors.scss and _mutual-funds.scss.
 */
@Component({
  selector: 'app-mutual-funds',
  standalone: true,
  imports: [
    DatePipe, ShellComponent, MfAnalysisComponent, MfFundDetailComponent, MfFundTableComponent, MfLandingComponent,
    MfSyncStatusComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mutual-funds.component.html',
})
export class MutualFundsComponent implements OnInit {
  readonly groups = signal<MfGroups | null>(null);
  readonly preferences = signal<MfPreferences>(EMPTY_PREFERENCES);
  readonly amcs = signal<MfAmc[]>([]);
  readonly favoriteFunds = signal<MfFundRow[]>([]);
  /** Funds of each opened category, largest first as loaded; shown in the user's order. */
  private readonly loadedFunds = signal<Readonly<Record<string, MfFundRow[]>>>({});
  readonly categoryErrors = signal<Readonly<Record<string, string>>>({});
  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');
  readonly filter = signal('');
  readonly view = signal<MainView>({ kind: 'landing' });
  /** Where Back goes from a fund. */
  readonly previous = signal<MainView | null>(null);
  readonly openedFund = signal<MfFundDetail | null>(null);
  private readonly openGroups = signal<ReadonlySet<string>>(new Set(['Equity']));
  private readonly openCategories = signal<ReadonlySet<string>>(new Set());
  readonly draggingKey = signal<string | null>(null);
  readonly announcement = signal('');

  readonly isFiltering = computed(() => !!this.filter().trim());
  readonly canReorder = computed(() => !!this.groups() && !this.isFiltering() && !this.isLoading());
  readonly views = computed(() => viewGroups(this.groups()?.groups ?? [], this.preferences().categoryOrder, this.filter()));
  private readonly categoryByKey = computed(() => new Map((this.groups()?.groups ?? [])
    .flatMap((group) => group.categories).map((category) => [category.key, category])));
  readonly favoriteCategories = computed(() => this.preferences().favoriteCategories
    .flatMap((key) => this.categoryByKey().get(key) ?? []));
  readonly favoriteFundSet = computed<ReadonlySet<string>>(() => new Set(this.preferences().favoriteFunds));
  private readonly favoriteCategorySet = computed<ReadonlySet<string>>(() => new Set(this.preferences().favoriteCategories));
  readonly currentCategory = computed(() => {
    const view = this.view();
    return view.kind === 'category' ? this.categoryByKey().get(view.key) ?? null : null;
  });
  readonly currentAmc = computed(() => {
    const view = this.view();
    return view.kind === 'amc' ? view : null;
  });
  readonly currentFundCode = computed(() => {
    const view = this.view();
    return view.kind === 'fund' ? view.code : null;
  });

  readonly crore = crore;

  private readonly catalogService = inject(MutualFundService);
  private readonly preferencesService = inject(MutualFundPreferencesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly saves$ = new Subject<QueuedSave>();
  private endDrag: ((keep: boolean) => void) | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.endDrag?.(false));
    // One save at a time, so the last move wins. Not ended with the page: a move made just before leaving is still saved.
    this.saves$.pipe(
      concatMap((save) => save.request.pipe(
        map(() => ({ save, failed: false })),
        catchError((error: unknown) => {
          this.saveError.set(apiErrorMessage(error, save.failure));
          return of({ save, failed: true });
        }),
      )),
    ).subscribe(({ save, failed }) => {
      if (!failed) {
        save.after?.();
      } else if (save.undo) {
        save.undo();
      } else {
        this.reloadPreferences();
      }
    });
    this.load();
  }

  /** The catalog (8082) and the user's favorites and order (8081); either can fail on its own. */
  load(): void {
    this.loadError.set('');
    this.loadedFunds.set({});
    this.categoryErrors.set({});
    forkJoin({
      groups: this.catalogService.getGroups().pipe(catchError((error: unknown) => {
        this.loadError.set(researchErrorMessage(error, 'The mutual fund categories could not be loaded.'));
        return of(null);
      })),
      amcs: this.catalogService.getAmcs().pipe(catchError(() => of<MfAmc[]>([]))),
      preferences: this.preferencesService.getPreferences().pipe(catchError((error: unknown) => {
        this.saveError.set(apiErrorMessage(error, 'Your favorites and order could not be loaded.'));
        return of(EMPTY_PREFERENCES);
      })),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ groups, amcs, preferences }) => {
      this.isLoading.set(false);
      this.groups.set(groups);
      this.amcs.set(amcs);
      this.preferences.set(preferences);
      this.loadFavoriteFunds();
      this.openCategories().forEach((key) => this.loadFunds(key));
    });
  }

  private reloadPreferences(): void {
    this.preferencesService.getPreferences().pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (preferences) => this.preferences.set(preferences), error: () => undefined });
  }

  show(view: MainView): void {
    this.view.set(view);
  }

  /** Shows the category and opens or closes its funds in the side list. */
  selectCategory(category: MfCategory): void {
    this.view.set({ kind: 'category', key: category.key });
    this.openCategories.update((keys) => toggled(keys, category.key));
    if (this.openCategories().has(category.key)) {
      this.openGroups.update((names) => new Set([...names, category.group]));
      this.loadFunds(category.key);
    }
  }

  openFund(schemeCode: string): void {
    const current = this.view();
    if (current.kind !== 'fund') {
      this.previous.set(current);
    }
    this.view.set({ kind: 'fund', code: schemeCode });
  }

  openAmc(amc: MfAmc): void {
    this.view.set({ kind: 'amc', code: amc.code, name: amc.name });
  }

  fundLoaded(fund: MfFundDetail): void {
    this.openedFund.set(fund);
  }

  fundsOf(categoryKey: string): MfFundRow[] {
    return inSavedOrder(this.loadedFunds()[categoryKey] ?? [], (fund) => fund.schemeCode,
      this.preferences().fundOrders[categoryKey]);
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  isGroupOpen(name: string): boolean {
    return this.isFiltering() || this.openGroups().has(name);
  }

  toggleGroup(name: string): void {
    this.openGroups.update((names) => toggled(names, name));
  }

  isCategoryOpen(key: string): boolean {
    return this.openCategories().has(key);
  }

  isCurrentCategory(key: string): boolean {
    return this.currentCategory()?.key === key;
  }

  isCurrentFund(code: string): boolean {
    return this.currentFundCode() === code;
  }

  isFavoriteFund(code: string): boolean {
    return this.favoriteFundSet().has(code);
  }

  isFavoriteCategory(key: string): boolean {
    return this.favoriteCategorySet().has(key);
  }

  private loadFunds(categoryKey: string): void {
    if (this.loadedFunds()[categoryKey]) {
      return;
    }
    this.catalogService.findFunds({ category: categoryKey, sort: 'AUM', size: SIDE_LIST_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (page) => this.loadedFunds.update((all) => ({ ...all, [categoryKey]: page.funds })),
        error: (error: unknown) => this.categoryErrors.update((all) => ({
          ...all, [categoryKey]: researchErrorMessage(error, 'The funds could not be loaded.'),
        })),
      });
  }

  /** Names of the favorite funds, for the list on top and the landing view. */
  private loadFavoriteFunds(): void {
    const codes = this.preferences().favoriteFunds;
    if (!codes.length) {
      this.favoriteFunds.set([]);
      return;
    }
    this.catalogService.findFunds({ codes, sort: 'NAME', ascending: true, size: codes.length })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (page) => this.favoriteFunds.set(page.funds), error: () => this.favoriteFunds.set([]) });
  }

  // ---- favorites -----------------------------------------------------------------------------------------

  /** Changes the star at once and puts it back, with the reason, if saving fails. */
  toggleFundFavorite(schemeCode: string): void {
    const isFavorite = !this.isFavoriteFund(schemeCode);
    this.saveError.set('');
    this.markFund(schemeCode, isFavorite);
    this.saves$.next({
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
    this.saves$.next({
      request: this.preferencesService.setCategoryFavorite(category.key, isFavorite),
      failure: `The favorite category ${category.name} could not be saved.`,
      undo: () => this.markCategory(category.key, !isFavorite),
    });
  }

  private markFund(code: string, favorite: boolean): void {
    this.preferences.update((prefs) => ({ ...prefs, favoriteFunds: favorite
      ? [...prefs.favoriteFunds.filter((other) => other !== code), code]
      : prefs.favoriteFunds.filter((other) => other !== code) }));
    if (!favorite) {
      this.favoriteFunds.update((rows) => rows.filter((row) => row.schemeCode !== code));
    }
  }

  private markCategory(key: string, favorite: boolean): void {
    this.preferences.update((prefs) => ({ ...prefs, favoriteCategories: favorite
      ? [...prefs.favoriteCategories.filter((other) => other !== key), key]
      : prefs.favoriteCategories.filter((other) => other !== key) }));
  }

  // ---- order ---------------------------------------------------------------------------------------------

  /** A category moves within its own type; the whole order is saved. Escape puts it back. */
  startCategoryDrag(event: PointerEvent, groupView: GroupView, category: MfCategory): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    const before = this.preferences();
    this.draggingKey.set(`c:${category.key}`);
    this.endDrag = startPointerDrag<string>({
      event, id: category.key,
      ids: () => this.categoryKeysOf(groupView.group.name),
      rowOf: (key) => this.host.nativeElement.querySelector(`[data-category-row="${key}"]`),
      moveTo: (place) => this.moveCategory(groupView.group.name, category.key, place),
      scrollBox: () => this.host.nativeElement.querySelector<HTMLElement>('.sector-list'),
      done: (keep) => this.finishDrag(keep, before, () => this.keepCategoryOrder(groupView.group.name, category)),
    });
  }

  startFundDrag(event: PointerEvent, category: MfCategory, fund: MfFundRow): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    const before = this.preferences();
    this.draggingKey.set(`f:${fund.schemeCode}`);
    this.endDrag = startPointerDrag<string>({
      event, id: fund.schemeCode,
      ids: () => this.fundsOf(category.key).map((other) => other.schemeCode),
      rowOf: (code) => this.host.nativeElement.querySelector(`[data-fund-row="${code}"]`),
      moveTo: (place) => this.moveFund(category.key, fund.schemeCode, place),
      scrollBox: () => this.host.nativeElement.querySelector<HTMLElement>('.sector-list'),
      done: (keep) => this.finishDrag(keep, before, () => this.keepFundOrder(category, fund)),
    });
  }

  moveCategoryWithKey(event: KeyboardEvent, groupView: GroupView, category: MfCategory): void {
    const keys = this.categoryKeysOf(groupView.group.name);
    const place = placeForKey(event.key, keys.indexOf(category.key), keys.length);
    if (place === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    event.preventDefault();
    if (place !== keys.indexOf(category.key) && place >= 0 && place < keys.length) {
      this.moveCategory(groupView.group.name, category.key, place);
      this.keepCategoryOrder(groupView.group.name, category);
    }
  }

  moveFundWithKey(event: KeyboardEvent, category: MfCategory, fund: MfFundRow): void {
    const codes = this.fundsOf(category.key).map((other) => other.schemeCode);
    const place = placeForKey(event.key, codes.indexOf(fund.schemeCode), codes.length);
    if (place === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    event.preventDefault();
    if (place !== codes.indexOf(fund.schemeCode) && place >= 0 && place < codes.length) {
      this.moveFund(category.key, fund.schemeCode, place);
      this.keepFundOrder(category, fund);
    }
  }

  private categoryKeysOf(groupName: string): string[] {
    return this.views().find((view) => view.group.name === groupName)?.categories.map((category) => category.key) ?? [];
  }

  private finishDrag(keep: boolean, before: MfPreferences, save: () => void): void {
    this.endDrag = null;
    this.draggingKey.set(null);
    if (!keep) {
      this.preferences.set(before);
    } else if (this.preferences() !== before) {
      save();
    }
  }

  /** Moves a category within its type; the other types keep their order. */
  private moveCategory(groupName: string, key: string, place: number): void {
    const moved = moveKey(this.categoryKeysOf(groupName), key, place);
    const order = this.views().flatMap((view) => view.group.name === groupName
      ? moved : view.categories.map((category) => category.key));
    this.preferences.update((prefs) => ({ ...prefs, categoryOrder: order }));
  }

  private moveFund(categoryKey: string, code: string, place: number): void {
    const moved = moveKey(this.fundsOf(categoryKey).map((fund) => fund.schemeCode), code, place);
    this.preferences.update((prefs) => ({ ...prefs, fundOrders: { ...prefs.fundOrders, [categoryKey]: moved } }));
  }

  private keepCategoryOrder(groupName: string, category: MfCategory): void {
    const keys = this.categoryKeysOf(groupName);
    this.announcement.set(`${category.name} moved to position ${keys.indexOf(category.key) + 1} of ${keys.length}.`);
    this.saveError.set('');
    this.saves$.next({
      request: this.preferencesService.saveCategoryOrder(allCategoryKeys(this.views())),
      failure: 'The order of the categories could not be saved.',
    });
  }

  private keepFundOrder(category: MfCategory, fund: MfFundRow): void {
    const codes = this.fundsOf(category.key).map((other) => other.schemeCode);
    this.announcement.set(`${fund.name} moved to position ${codes.indexOf(fund.schemeCode) + 1} of ${codes.length}.`);
    this.saveError.set('');
    this.saves$.next({
      request: this.preferencesService.saveFundOrder(category.key, codes),
      failure: `The order of the funds in ${category.name} could not be saved.`,
    });
  }
}
