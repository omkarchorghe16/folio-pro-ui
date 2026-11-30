import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, concatMap, map, of, Subject, switchMap } from 'rxjs';
import { ResearchIndustry, ResearchMarket, ResearchSector } from '../../core/models/sector-research.models';
import { apiErrorMessage } from '../../core/services/api-error';
import { FavoriteSectorsService } from '../../core/services/favorite-sectors.service';
import { SectorOrderService } from '../../core/services/sector-order.service';
import { SectorResearchService, researchErrorMessage } from '../../core/services/sector-research.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AddSectorDialogComponent } from './add-sector-dialog.component';
import { SectorDetailComponent } from './sector-detail.component';
import { moveWithinGroup, orderSectors } from './sector-order';

const DRAG_SCROLL_EDGE_PIXELS = 36;
const DRAG_SCROLL_STEP_PIXELS = 12;

/** Sectors page: the US or India sector list beside the picked sector's AI analysis. Styles: styles.scss. */
@Component({
  selector: 'app-sectors',
  standalone: true,
  imports: [ShellComponent, AddSectorDialogComponent, SectorDetailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-shell>
      <div class="page-shell sectors-page">
        <div class="page-header">
          <div><h1>Sectors</h1><p>US and India sectors with saved AI analysis.</p></div>
          <div role="group" aria-label="Market">
            @for (option of markets; track option.value) {
              <button type="button" class="research-button" [attr.aria-pressed]="option.value === market()"
                (click)="showMarket(option.value)">{{ option.label }}</button>
            }
          </div>
        </div>
        <div class="sectors-layout">
          <nav class="card sector-list" aria-label="Sectors">
            <input type="search" aria-label="Filter sectors" placeholder="Filter sectors" [value]="filter()"
              (input)="updateFilter($event)">
            <button type="button" class="research-button" (click)="isAdding.set(true)">＋ Add sector</button>
            <div role="status">
              @if (isLoading()) { <p class="research-note">Loading sectors…</p> }
              @else if (!error() && !shownSectors().length) { <p class="research-note">No sector matches.</p> }
            </div>
            @if (error()) {
              <p class="research-error" role="alert">{{ error() }}
                <button type="button" class="research-button" (click)="loadSectors()">Try again</button></p>
            }
            @if (favoritesError()) {
              <p class="research-error" role="alert">{{ favoritesError() }}
                @if (!favoriteIds()) {
                  <button type="button" class="research-button" (click)="loadFavorites()">Try again</button>
                }</p>
            }
            @if (customOrder()?.length) {
              <button type="button" class="research-button" (click)="resetOrder()">Reset to A–Z</button>
            }
            <p id="reorder-help" class="visually-hidden">Drag, or press the up and down arrow keys, Home or End, to move
              a sector within its group.</p>
            <p class="visually-hidden" aria-live="polite">{{ announcement() }}</p>
            @if (isFiltering()) { <p class="research-note">Clear the filter to rearrange sectors.</p> }
            @if (orderError()) {
              <p class="research-error" role="alert">{{ orderError() }}
                <button type="button" class="research-button" (click)="retryOrder()">Try again</button></p>
            }
            <ul>
              @for (sector of shownSectors(); track sector.id; let index = $index) {
                @if (shownFavoriteCount() && (index === 0 || index === shownFavoriteCount())) {
                  <li class="list-heading">{{ index === 0 ? 'Favorites' : 'Other sectors' }}</li>
                }
                <li class="sector-row" [attr.data-row-id]="sector.id" [class.dragging]="sector.id === draggingId()">
                  <button type="button" class="drag-handle" [attr.data-move-id]="sector.id"
                    [attr.aria-label]="'Move ' + sector.name" aria-describedby="reorder-help" [disabled]="!canReorder()"
                    (pointerdown)="startDrag($event, sector)" (keydown)="moveWithKey($event, sector)">⠿</button>
                  <button type="button" class="favorite-star" [attr.data-sector-id]="sector.id"
                    [attr.aria-label]="'Favorite ' + sector.name" [attr.aria-pressed]="isFavorite(sector.id)"
                    [disabled]="!favoriteIds() || savingIds().has(sector.id)" (click)="toggleFavorite(sector)">
                    {{ isFavorite(sector.id) ? '★' : '☆' }}</button>
                  <button type="button" class="sector-pick" (click)="select(sector)"
                    [attr.aria-current]="sector.id === selected()?.id && !selectedIndustry() ? 'true' : null">
                    <span class="sector-name">{{ sector.name }}</span>
                  </button>
                </li>
                @if (sector.id === selected()?.id) {
                  <li>
                    <ul class="industry-list" [attr.aria-label]="'Industries of ' + sector.name">
                      @for (industry of industries(); track industry.id) {
                        <li><button type="button" class="sector-pick" (click)="selectedIndustry.set(industry)"
                          [attr.aria-current]="industry.id === selectedIndustry()?.id ? 'true' : null">
                          <span class="industry-name">{{ industry.name }}</span>
                        </button></li>
                      }
                      @if (industriesError()) {
                        <li class="research-error" role="alert">{{ industriesError() }}
                          <button type="button" class="research-button" (click)="loadIndustries()">Try again</button></li>
                      } @else {
                        <li><button type="button" class="research-button" (click)="isAddingIndustry.set(true)">＋ Add industry</button></li>
                      }
                    </ul>
                  </li>
                }
              }
            </ul>
          </nav>
          <div class="sector-detail">
            @for (report of reports(); track report.key) {
              <app-sector-detail [market]="market()" [sector]="report.sector" [industry]="report.industry"
                [industryNames]="industryNames()"
                (openIndustry)="openIndustry($event)" (back)="selectedIndustry.set(null)" />
            } @empty {
              <div class="card research-card"><p class="research-note">Pick a sector. A saved analysis opens at once; a
                sector without one is sent to Gemini, or to Groq if Gemini gives nothing.</p></div>
            }
          </div>
        </div>
      </div>
      @if (isAdding()) {
        <app-add-sector-dialog [market]="market()" (closed)="isAdding.set(false)" (added)="showAdded($event)" />
      }
      @if (isAddingIndustry() && selected(); as sector) {
        <app-add-sector-dialog [market]="market()" [sector]="sector" (closed)="isAddingIndustry.set(false)"
          (added)="showAddedIndustry($event)" />
      }
    </app-shell>
  `,
})
export class SectorsComponent implements OnInit {
  readonly markets: readonly { value: ResearchMarket; label: string }[] = [
    { value: 'US', label: 'US' }, { value: 'INDIA', label: 'India' },
  ];
  readonly market = signal<ResearchMarket>('US');
  readonly sectors = signal<ResearchSector[]>([]);
  readonly selected = signal<ResearchSector | null>(null);
  /** The industries of the selected sector. */
  readonly industries = signal<ResearchIndustry[]>([]);
  readonly selectedIndustry = signal<ResearchIndustry | null>(null);
  readonly industriesError = signal('');
  readonly isAddingIndustry = signal(false);
  readonly industryNames = computed(() => this.industries().map((industry) => industry.name));
  /** The report shown, if any. Its key makes a new report component for each market, sector and industry. */
  readonly reports = computed(() => {
    const sector = this.selected();
    const industry = this.selectedIndustry();
    return sector ? [{ key: `${this.market()}-${sector.id}-${industry?.id ?? ''}`, sector, industry }] : [];
  });
  readonly filter = signal('');
  readonly isLoading = signal(false);
  readonly isAdding = signal(false);
  readonly error = signal('');
  /** The user's favorites of the shown market; null until loaded. */
  readonly favoriteIds = signal<ReadonlySet<number> | null>(null);
  readonly savingIds = signal<ReadonlySet<number>>(new Set());
  readonly favoritesError = signal('');
  private readonly matchingSectors = computed(() => {
    const text = this.filter().trim().toLowerCase();
    return this.sectors().filter((sector) => sector.name.toLowerCase().includes(text));
  });
  /** The ids in the order the user arranged, empty for A to Z; null until the saved order is loaded. */
  readonly customOrder = signal<number[] | null>(null);
  readonly draggingId = signal<number | null>(null);
  readonly announcement = signal('');
  readonly orderError = signal('');
  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Moving before the saved order is loaded would overwrite it. */
  readonly canReorder = computed(() => !!this.customOrder() && !this.isFiltering());
  /** Favorites first; each group is in the user's order. */
  readonly shownSectors = computed(() => {
    const ordered = orderSectors(this.matchingSectors(), this.customOrder() ?? []);
    return [
      ...ordered.filter((sector) => this.isFavorite(sector.id)),
      ...ordered.filter((sector) => !this.isFavorite(sector.id)),
    ];
  });
  readonly shownFavoriteCount = computed(() =>
    this.matchingSectors().filter((sector) => this.isFavorite(sector.id)).length);

  private readonly sectorResearchService = inject(SectorResearchService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly load$ = new Subject<ResearchMarket>();
  private readonly favoriteSectorsService = inject(FavoriteSectorsService);
  private readonly favorites$ = new Subject<ResearchMarket>();
  private readonly sectorOrderService = inject(SectorOrderService);
  private readonly order$ = new Subject<ResearchMarket>();
  private readonly orderSaves$ = new Subject<{ market: ResearchMarket; sectorIds: number[] }>();
  private readonly industries$ = new Subject<{ sectorId: number; market: ResearchMarket } | null>();
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  /** Ends a drag that is under way, keeping the order shown or not. */
  private endDrag: ((keep: boolean) => void) | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.endDrag?.(false));
    this.load$.pipe(
      // A newer market replaces a list that is still loading.
      switchMap((market) => this.sectorResearchService.listSectors(market).pipe(
        catchError((error: unknown) => {
          this.error.set(researchErrorMessage(error, 'The sectors could not be loaded.'));
          return of<ResearchSector[]>([]);
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((sectors) => {
      this.sectors.set(sectors);
      this.isLoading.set(false);
    });
    this.favorites$.pipe(
      switchMap((market) => this.favoriteSectorsService.listFavoriteSectorIds(market).pipe(
        catchError((error: unknown) => {
          this.favoritesError.set(apiErrorMessage(error, 'Favorites could not be loaded.'));
          return of(null);
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((sectorIds) => this.favoriteIds.set(sectorIds && new Set(sectorIds)));
    this.order$.pipe(
      switchMap((market) => this.sectorOrderService.getSectorOrder(market).pipe(
        catchError((error: unknown) => {
          this.orderError.set(apiErrorMessage(error, 'Your sector order could not be loaded.'));
          return of(null);
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((sectorIds) => this.customOrder.set(sectorIds));
    // One save at a time, so the last move wins. Not ended with the page: a move made just before leaving is still saved.
    this.orderSaves$.pipe(
      concatMap(({ market, sectorIds }) => this.sectorOrderService.saveSectorOrder(market, sectorIds).pipe(
        map(() => ({ market, failure: '' })),
        catchError((error: unknown) =>
          of({ market, failure: apiErrorMessage(error, 'The sector order could not be saved.') })),
      )),
    ).subscribe(({ market, failure }) => {
      if (market === this.market()) {
        this.orderError.set(failure);
      }
    });
    this.industries$.pipe(
      // Picking another sector replaces a list that is still loading.
      switchMap((wanted) => !wanted ? of(null) : this.sectorResearchService
        .listIndustries(wanted.sectorId, wanted.market).pipe(
          catchError((error: unknown) => {
            this.industriesError.set(researchErrorMessage(error, 'The industries could not be loaded.'));
            return of(null);
          }),
        )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((industries) => this.industries.set(industries ?? []));
    this.loadSectors();
    this.loadFavorites();
    this.loadOrder();
  }

  /** Opens the sector's report, from one of its industries too, and lists its industries. */
  select(sector: ResearchSector): void {
    this.selectedIndustry.set(null);
    if (sector.id !== this.selected()?.id) {
      this.selected.set(sector);
      this.industries.set([]);
      this.loadIndustries();
    }
  }

  loadIndustries(): void {
    this.industriesError.set('');
    const sector = this.selected();
    this.industries$.next(sector && { sectorId: sector.id, market: this.market() });
  }

  openIndustry(name: string): void {
    const industry = this.industries().find((candidate) => candidate.name === name);
    if (industry) {
      this.selectedIndustry.set(industry);
      globalThis.scrollTo?.({ top: 0 });
    }
  }

  /** Adds the new industry to the list without opening it, so no AI call is made yet. */
  showAddedIndustry(industry: ResearchIndustry): void {
    this.isAddingIndustry.set(false);
    this.industries.update((industries) =>
      [...industries, industry].sort((first, second) => first.name.localeCompare(second.name)));
  }

  loadFavorites(): void {
    this.favoritesError.set('');
    this.favoriteIds.set(null);
    this.savingIds.set(new Set());
    this.favorites$.next(this.market());
  }

  isFavorite(sectorId: number): boolean {
    return !!this.favoriteIds()?.has(sectorId);
  }

  /** Moves the sector at once and moves it back if saving fails. */
  toggleFavorite(sector: ResearchSector): void {
    const market = this.market();
    const isFavorite = !this.isFavorite(sector.id);
    this.favoritesError.set('');
    this.markFavorite(sector.id, isFavorite);
    this.savingIds.update((ids) => withId(ids, sector.id, true));
    this.keepFocus(`[data-sector-id="${sector.id}"]`);
    this.favoriteSectorsService.setSectorFavorite(market, sector.id, isFavorite).subscribe({
      next: () => this.finishSaving(sector.id),
      error: (error: unknown) => {
        // The list of another market is shown by now: nothing here to move back.
        if (market === this.market()) {
          this.markFavorite(sector.id, !isFavorite);
          this.finishSaving(sector.id);
          this.favoritesError.set(apiErrorMessage(error, `The favorite ${sector.name} could not be saved.`));
        }
      },
    });
  }

  loadSectors(): void {
    this.error.set('');
    this.isLoading.set(true);
    this.load$.next(this.market());
  }

  showMarket(market: ResearchMarket): void {
    if (market === this.market()) {
      return;
    }
    this.endDrag?.(false);
    this.market.set(market);
    this.announcement.set('');
    this.selected.set(null);
    this.selectedIndustry.set(null);
    this.industries.set([]);
    this.loadIndustries();
    this.filter.set('');
    this.sectors.set([]);
    this.loadSectors();
    this.loadFavorites();
    this.loadOrder();
  }

  updateFilter(event: Event): void {
    this.filter.set((event.target as HTMLInputElement).value);
  }

  /** Adds the new sector to the list without opening it, so no AI call is made yet. */
  showAdded(sector: ResearchSector): void {
    this.isAdding.set(false);
    this.filter.set(sector.name);
    this.sectors.update((sectors) => [...sectors, sector].sort((first, second) => first.name.localeCompare(second.name)));
  }

  /** The mouse, pen or finger drags a sector by its handle; Escape puts it back. */
  startDrag(event: PointerEvent, sector: ResearchSector): void {
    if (event.button !== 0 || !this.canReorder() || this.endDrag) {
      return;
    }
    // Keeps the page from selecting text or scrolling under the pointer.
    event.preventDefault();
    const before = this.customOrder();
    const move = (moved: PointerEvent) => this.dragTo(sector.id, moved.clientY);
    const drop = () => this.endDrag?.(true);
    const cancel = () => this.endDrag?.(false);
    const escape = (key: KeyboardEvent) => {
      if (key.key === 'Escape') {
        cancel();
      }
    };
    // On the window, so the drag goes on while the row moves under the pointer.
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', drop);
    globalThis.addEventListener('pointercancel', cancel);
    globalThis.addEventListener('keydown', escape);
    this.draggingId.set(sector.id);
    this.endDrag = (keep) => {
      globalThis.removeEventListener('pointermove', move);
      globalThis.removeEventListener('pointerup', drop);
      globalThis.removeEventListener('pointercancel', cancel);
      globalThis.removeEventListener('keydown', escape);
      this.endDrag = null;
      this.draggingId.set(null);
      if (!keep) {
        this.customOrder.set(before);
      } else if (this.customOrder() !== before) {
        this.keepOrder(sector);
      }
    };
  }

  moveWithKey(event: KeyboardEvent, sector: ResearchSector): void {
    const group = this.groupOf(sector.id);
    const place = group.findIndex((member) => member.id === sector.id);
    const target = { ArrowUp: place - 1, ArrowDown: place + 1, Home: 0, End: group.length - 1 }[event.key];
    if (target === undefined || !this.canReorder() || this.endDrag) {
      return;
    }
    // The keys move the sector instead of scrolling the list.
    event.preventDefault();
    if (target !== place && target >= 0 && target < group.length) {
      this.moveSector(sector.id, target);
      this.keepOrder(sector);
      this.keepFocus(`[data-move-id="${sector.id}"]`);
    }
  }

  resetOrder(): void {
    this.customOrder.set([]);
    this.saveOrder();
    this.announcement.set('Sectors are listed from A to Z again.');
  }

  /** Saves the order shown again, or loads the saved one if that is what failed. */
  retryOrder(): void {
    if (this.customOrder()) {
      this.saveOrder();
    } else {
      this.loadOrder();
    }
  }

  private loadOrder(): void {
    this.orderError.set('');
    this.customOrder.set(null);
    this.order$.next(this.market());
  }

  private saveOrder(): void {
    this.orderError.set('');
    this.orderSaves$.next({ market: this.market(), sectorIds: this.customOrder() ?? [] });
  }

  /** Puts the dragged sector before the first row of its group whose middle is below the pointer. */
  private dragTo(sectorId: number, pointerY: number): void {
    const others = this.groupOf(sectorId).filter((sector) => sector.id !== sectorId);
    const place = others.filter((sector) => {
      const box = this.host.nativeElement.querySelector(`[data-row-id="${sector.id}"]`)?.getBoundingClientRect();
      return box && box.top + box.height / 2 < pointerY;
    }).length;
    if (place !== this.groupOf(sectorId).findIndex((sector) => sector.id === sectorId)) {
      this.moveSector(sectorId, place);
    }
    this.scrollListNear(pointerY);
  }

  /** The shown sectors that share the sector's group: the favorites, or the others. */
  private groupOf(sectorId: number): ResearchSector[] {
    return this.shownSectors().filter((sector) => this.isFavorite(sector.id) === this.isFavorite(sectorId));
  }

  private moveSector(sectorId: number, place: number): void {
    const order = orderSectors(this.sectors(), this.customOrder() ?? []).map((sector) => sector.id);
    const group = new Set(this.groupOf(sectorId).map((sector) => sector.id));
    this.customOrder.set(moveWithinGroup(order, group, sectorId, place));
  }

  private keepOrder(sector: ResearchSector): void {
    const group = this.groupOf(sector.id);
    const place = group.findIndex((member) => member.id === sector.id) + 1;
    this.announcement.set(`${sector.name} moved to position ${place} of ${group.length}.`);
    this.saveOrder();
  }

  /** Scrolls the list while the pointer is near its top or bottom edge. */
  private scrollListNear(pointerY: number): void {
    const list = this.host.nativeElement.querySelector<HTMLElement>('.sector-list');
    const box = list?.getBoundingClientRect();
    if (!list || !box?.height) {
      return;
    }
    if (pointerY < box.top + DRAG_SCROLL_EDGE_PIXELS) {
      list.scrollTop -= DRAG_SCROLL_STEP_PIXELS;
    } else if (pointerY > box.bottom - DRAG_SCROLL_EDGE_PIXELS) {
      list.scrollTop += DRAG_SCROLL_STEP_PIXELS;
    }
  }

  private markFavorite(sectorId: number, isFavorite: boolean): void {
    this.favoriteIds.update((ids) => ids && withId(ids, sectorId, isFavorite));
  }

  private finishSaving(sectorId: number): void {
    this.savingIds.update((ids) => withId(ids, sectorId, false));
    this.keepFocus(`[data-sector-id="${sectorId}"]`);
  }

  /** Moving a row, or disabling its star while saving, takes the keyboard focus away. */
  private keepFocus(selector: string): void {
    afterNextRender(() => {
      const active = document.activeElement;
      if (!active || active === document.body) {
        this.host.nativeElement.querySelector<HTMLButtonElement>(selector)?.focus();
      }
    }, { injector: this.injector });
  }
}

function withId(ids: ReadonlySet<number>, id: number, isIncluded: boolean): Set<number> {
  const next = new Set(ids);
  if (isIncluded) {
    next.add(id);
  } else {
    next.delete(id);
  }
  return next;
}
