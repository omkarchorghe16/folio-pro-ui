import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { routeMarket } from '../../core/features/market-routes';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { ResearchIndustry, ResearchMarket, ResearchSector } from '../../core/sectors/sector-research.models';
import { FavoriteSectorsService } from '../../core/sectors/favorite-sectors.service';
import { SectorOrderService } from '../../core/sectors/sector-order.service';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';
import { FavoriteBarComponent } from '../../shared/components/favorite-bar/favorite-bar.component';
import { DeleteButtonComponent } from '../../shared/components/delete-button/delete-button.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { FavoriteOrderedList } from '../../shared/state/favorite-ordered-list';
import { lastMarket, rememberMarket } from '../../shared/state/market-memory';
import { MenuHomeComponent } from '../../shared/ui/menu-home.component';
import { showTop } from '../../shared/utils/show-top';
import { AddSectorDialogComponent } from './add-sector-dialog.component';
import { DeleteSectorDialogComponent } from './delete-sector-dialog.component';
import { SectorDetailComponent } from './sector-detail.component';
import { SectorsLandingComponent } from './sectors-landing.component';
import { moveWithinGroup, orderSectors } from './sector-order';
import { AuthService } from '../../core/auth/auth.service';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { PreferencesService, marketOf } from '../../core/preferences/preferences.service';

/** Sectors page: the US or India sector list beside the picked sector's AI analysis. Styles: src/styles. */
@Component({
  selector: 'app-sectors',
  standalone: true,
  imports: [
    ShellComponent,
    FavoriteBarComponent,
    AddSectorDialogComponent,
    DeleteSectorDialogComponent,
    DeleteButtonComponent,
    SectorDetailComponent,
    SectorsLandingComponent,
    MenuHomeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sectors.component.html',
})
export class SectorsComponent implements OnInit {
  private readonly features = inject(FeatureFlagsService);
  /** Only admins add sectors and industries; everyone else can filter, favorite, reorder and read. */
  readonly isAdmin = inject(AuthService).isAdmin;
  /**
   * The market is the address (`/sectors/us`, `/sectors/india`): another market is another page. Without one in the route
   * the page starts on the market last used here, else the Settings default.
   */
  readonly market = signal<ResearchMarket>(
    routeMarket(inject(ActivatedRoute)) ??
      this.features.pickMarket(
        'sectors',
        lastMarket<ResearchMarket>('sectors', marketOf(inject(PreferencesService).preferences(), 'INDIA'), 'INDIA'),
        ['US', 'INDIA'],
      ),
  );
  readonly sectors = signal<ResearchSector[]>([]);
  readonly selected = signal<ResearchSector | null>(null);
  /** The industries of the selected sector. */
  readonly industries = signal<ResearchIndustry[]>([]);
  readonly selectedIndustry = signal<ResearchIndustry | null>(null);
  readonly industriesError = signal('');
  readonly isAddingIndustry = signal(false);
  /** False while the industries of the picked sector are folded away; picking another sector opens them again. */
  readonly industriesOpen = signal(true);
  /** The sector an admin is asked to confirm deleting. */
  readonly deleting = signal<ResearchSector | null>(null);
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
  private readonly matchingSectors = computed(() => {
    const text = this.filter().trim().toLowerCase();
    return this.sectors().filter((sector) => sector.name.toLowerCase().includes(text));
  });
  readonly isFiltering = computed(() => !!this.filter().trim());

  private readonly sectorResearchService = inject(SectorResearchService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly load$ = new Subject<ResearchMarket>();
  private readonly favoriteSectorsService = inject(FavoriteSectorsService);
  private readonly sectorOrderService = inject(SectorOrderService);
  /** The industry to open once the industries of its sector are loaded. */
  private wantedIndustryId: number | null = null;
  private readonly industries$ = new Subject<{ sectorId: number; market: ResearchMarket } | null>();
  /** Favorite sectors and the user's order of them. */
  readonly list = new FavoriteOrderedList<number, ResearchMarket, ResearchSector>({
    market: () => this.market(),
    matching: () => this.matchingSectors(),
    all: () => this.sectors(),
    arrange: orderSectors,
    moveWithinGroup,
    canReorder: () => !this.isFiltering(),
    loadFavoriteIds: (market) => this.favoriteSectorsService.listFavoriteSectorIds(market),
    saveFavorite: (market, id, isFavorite) => this.favoriteSectorsService.setSectorFavorite(market, id, isFavorite),
    loadOrder: (market) => this.sectorOrderService.getSectorOrder(market),
    saveOrder: (market, ids) => this.sectorOrderService.saveSectorOrder(market, ids),
    starAttribute: 'data-sector-id',
    orderLoadFailure: 'Your sector order could not be loaded.',
    orderSaveFailure: 'The sector order could not be saved.',
    resetAnnouncement: 'Sectors are listed from A to Z again.',
  });

  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  ngOnInit(): void {
    rememberMarket('sectors', this.market());
    this.load$
      .pipe(
        // A newer market replaces a list that is still loading.
        switchMap((market) =>
          this.sectorResearchService.listSectors(market).pipe(
            catchError((error: unknown) => {
              this.error.set(researchErrorMessage(error, 'The sectors could not be loaded.'));
              return of<ResearchSector[]>([]);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((sectors) => {
        this.sectors.set(sectors);
        this.isLoading.set(false);
      });
    this.industries$
      .pipe(
        // Picking another sector replaces a list that is still loading.
        switchMap((wanted) =>
          !wanted
            ? of(null)
            : this.sectorResearchService.listIndustries(wanted.sectorId, wanted.market).pipe(
                catchError((error: unknown) => {
                  this.industriesError.set(researchErrorMessage(error, 'The industries could not be loaded.'));
                  return of(null);
                }),
              ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((industries) => {
        this.industries.set(industries ?? []);
        const wanted = industries?.find((industry) => industry.id === this.wantedIndustryId);
        this.wantedIndustryId = null;
        if (wanted) {
          this.selectIndustry(wanted);
        }
      });
    this.loadSectors();
    this.list.load();
  }

  /** Opens the sector's report, from one of its industries too, and lists its industries. */
  select(sector: ResearchSector): void {
    this.wantedIndustryId = null;
    this.selectedIndustry.set(null);
    if (sector.id !== this.selected()?.id) {
      this.industriesOpen.set(true);
      this.selected.set(sector);
      this.industries.set([]);
      this.loadIndustries();
    }
    showTop(this.detail()?.nativeElement);
  }

  /** The arrow beside a sector: opens the sector, or folds its industries away and opens them again. */
  toggle(sector: ResearchSector): void {
    if (sector.id === this.selected()?.id) {
      this.industriesOpen.update((open) => !open);
      return;
    }
    this.select(sector);
  }

  /** A favorite button above the list, or a card of the default view: opens the sector and brings it into sight on the left. */
  selectFavorite(id: number): void {
    const sector = this.sectors().find((candidate) => candidate.id === id);
    if (!sector) {
      return;
    }
    this.filter.set('');
    this.select(sector);
    afterNextRender(() => this.host.nativeElement.querySelector(`[data-row-id="${id}"]`)?.scrollIntoView?.({ block: 'nearest' }), {
      injector: this.injector,
    });
  }

  loadIndustries(): void {
    this.industriesError.set('');
    const sector = this.selected();
    this.industries$.next(sector && { sectorId: sector.id, market: this.market() });
  }

  openIndustry(name: string): void {
    const industry = this.industries().find((candidate) => candidate.name === name);
    if (industry) {
      this.selectIndustry(industry);
    }
  }

  /** Opens the industry's report; null goes back to the sector's. */
  selectIndustry(industry: ResearchIndustry | null): void {
    this.selectedIndustry.set(industry);
    showTop(this.detail()?.nativeElement);
  }

  /** From the default view: opens the sector, then the industry when its list has come. */
  showIndustry(sectorId: number, industryId: number): void {
    this.selectFavorite(sectorId);
    this.wantedIndustryId = industryId;
  }

  /** Back to the default view. */
  showHome(): void {
    this.wantedIndustryId = null;
    this.selected.set(null);
    this.selectedIndustry.set(null);
    this.industries.set([]);
    this.loadIndustries();
    showTop(this.detail()?.nativeElement);
  }

  /** Adds the new industry to the list without opening it, so no AI call is made yet. */
  showAddedIndustry(industry: ResearchIndustry): void {
    this.isAddingIndustry.set(false);
    this.industries.update((industries) => [...industries, industry].sort((first, second) => first.name.localeCompare(second.name)));
  }

  loadSectors(): void {
    this.error.set('');
    this.isLoading.set(true);
    this.load$.next(this.market());
  }

  updateFilter(event: Event): void {
    this.filter.set((event.target as HTMLInputElement).value);
  }

  /** Adds the new sector to the list without opening it, so no AI call is made yet. */
  showAdded(sector: ResearchSector): void {
    this.isAdding.set(false);
    // The market the sector was added to is the one to open at the next visit or reload.
    rememberMarket('sectors', this.market());
    this.filter.set(sector.name);
    this.sectors.update((sectors) => [...sectors, sector].sort((first, second) => first.name.localeCompare(second.name)));
  }

  /** The sector is gone for everyone: drops it from the list, and from the page if it was open. */
  showDeleted(sector: ResearchSector): void {
    this.deleting.set(null);
    rememberMarket('sectors', this.market());
    this.sectors.update((sectors) => sectors.filter((candidate) => candidate.id !== sector.id));
    if (this.selected()?.id === sector.id) {
      this.selected.set(null);
      this.selectedIndustry.set(null);
      this.industries.set([]);
      this.loadIndustries();
    }
  }
}
