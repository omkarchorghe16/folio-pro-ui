import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { AI_PROVIDER_NAMES, ResearchIndustry, ResearchMarket, ResearchSector } from '../../core/models/sector-research.models';
import { apiErrorMessage } from '../../core/services/api-error';
import { FavoriteSectorsService } from '../../core/services/favorite-sectors.service';
import { SectorResearchService, researchErrorMessage } from '../../core/services/sector-research.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { AddSectorDialogComponent } from './add-sector-dialog.component';
import { AnalysisAge, toAnalysisAge } from './analysis-age';
import { SavedAnalyses, SectorDetailComponent } from './sector-detail.component';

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
            <ul>
              @for (sector of shownSectors(); track sector.id; let index = $index) {
                @if (shownFavoriteCount() && (index === 0 || index === shownFavoriteCount())) {
                  <li class="list-heading">{{ index === 0 ? 'Favorites' : 'Other sectors' }}</li>
                }
                <li class="sector-row">
                  <button type="button" class="favorite-star" [attr.data-sector-id]="sector.id"
                    [attr.aria-label]="'Favorite ' + sector.name" [attr.aria-pressed]="isFavorite(sector.id)"
                    [disabled]="!favoriteIds() || savingIds().has(sector.id)" (click)="toggleFavorite(sector)">
                    {{ isFavorite(sector.id) ? '★' : '☆' }}</button>
                  <button type="button" class="sector-pick" (click)="select(sector)"
                    [attr.aria-current]="sector.id === selected()?.id && !selectedIndustry() ? 'true' : null">
                    <span class="sector-name">{{ sector.name }}</span>
                    @if (sector.savedProviders.length) {
                      <small>Saved: {{ savedNames(sector) }}</small>
                      @if (ageOf(sector); as age) {
                        <small class="age-badge" [attr.data-freshness]="age.freshness" [title]="age.advice">{{ age.label }}</small>
                      }
                    }
                  </button>
                </li>
                @if (sector.id === selected()?.id) {
                  <li>
                    <ul class="industry-list" [attr.aria-label]="'Industries of ' + sector.name">
                      @for (industry of industries(); track industry.id) {
                        <li><button type="button" class="sector-pick" (click)="selectedIndustry.set(industry)"
                          [attr.aria-current]="industry.id === selectedIndustry()?.id ? 'true' : null">
                          <span class="industry-name">{{ industry.name }}</span>
                          @if (ageOf(industry); as age) {
                            <small class="age-badge" [attr.data-freshness]="age.freshness" [title]="age.advice">{{ age.label }}</small>
                          }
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
                [industryNames]="industryNames()" (savedChange)="markSaved(report.sector.id, $event)"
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
  /** Favorites first; each group keeps the A to Z order. */
  readonly shownSectors = computed(() => [
    ...this.matchingSectors().filter((sector) => this.isFavorite(sector.id)),
    ...this.matchingSectors().filter((sector) => !this.isFavorite(sector.id)),
  ]);
  readonly shownFavoriteCount = computed(() =>
    this.matchingSectors().filter((sector) => this.isFavorite(sector.id)).length);

  private readonly sectorResearchService = inject(SectorResearchService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly load$ = new Subject<ResearchMarket>();
  private readonly favoriteSectorsService = inject(FavoriteSectorsService);
  private readonly favorites$ = new Subject<ResearchMarket>();
  private readonly industries$ = new Subject<{ sectorId: number; market: ResearchMarket } | null>();
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  ngOnInit(): void {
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
    this.keepFocus(sector.id);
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
    this.market.set(market);
    this.selected.set(null);
    this.selectedIndustry.set(null);
    this.industries.set([]);
    this.loadIndustries();
    this.filter.set('');
    this.sectors.set([]);
    this.loadSectors();
    this.loadFavorites();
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

  /** Notes what is saved for the report shown: the selected industry, else the sector. */
  markSaved(sectorId: number, saved: SavedAnalyses): void {
    const industryId = this.selectedIndustry()?.id;
    if (industryId !== undefined) {
      this.industries.update((industries) => industries.map((industry) =>
        industry.id === industryId ? { ...industry, ...saved } : industry));
      return;
    }
    this.sectors.update((sectors) => sectors.map((sector) =>
      sector.id === sectorId ? { ...sector, ...saved } : sector));
  }

  ageOf(sector: ResearchSector): AnalysisAge | null {
    return toAnalysisAge(sector.lastGeneratedAt);
  }

  savedNames(sector: ResearchSector): string {
    return sector.savedProviders.map((provider) => AI_PROVIDER_NAMES[provider]).join(', ');
  }

  private markFavorite(sectorId: number, isFavorite: boolean): void {
    this.favoriteIds.update((ids) => ids && withId(ids, sectorId, isFavorite));
  }

  private finishSaving(sectorId: number): void {
    this.savingIds.update((ids) => withId(ids, sectorId, false));
    this.keepFocus(sectorId);
  }

  /** Moving a row, or disabling its star while saving, takes the keyboard focus away. */
  private keepFocus(sectorId: number): void {
    afterNextRender(() => {
      const active = document.activeElement;
      if (!active || active === document.body) {
        this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-sector-id="${sectorId}"]`)?.focus();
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
