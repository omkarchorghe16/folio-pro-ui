import { CommonModule } from '@angular/common';
import { HttpErrorResponse, HttpEventType, HttpResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  Observable, Subject, Subscription, catchError, concatMap, debounceTime, distinctUntilChanged, forkJoin, from, map, of, switchMap,
} from 'rxjs';
import { WatchlistGroup, WatchlistItem, WatchlistMarket } from '../../core/models/wealth.models';
import { NseSymbol, NseSymbolsService } from '../../core/services/nse-symbols.service';
import { UsSymbol, UsSymbolsService } from '../../core/services/us-symbols.service';
import { MarketResponse } from '../../core/services/market-polling';
import { IndiaMarketService } from '../../core/services/india-market.service';
import { UsMarketService } from '../../core/services/us-market.service';
import { TapetideProfileService, TapetideStatus } from '../../core/services/tapetide-profile.service';
import {
  WatchlistImportMarket,
  WatchlistImportResponse,
  WatchlistImportService,
} from '../../core/services/watchlist-import.service';
import { WatchlistExportService } from '../../core/services/watchlist-export.service';
import { ApiWatchlist, WatchlistsService } from '../../core/services/watchlists.service';
import {
  WatchlistColumnPreferencesResponse,
  WatchlistColumnPreferencesService,
} from '../../core/services/watchlist-column-preferences.service';
import { environment } from '../../../environments/environment';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import {
  AMOUNT_COLUMNS, PERCENT_COLUMNS, WATCHLIST_COLUMNS, WatchlistColumn, WatchlistColumnKey,
} from './watchlist-columns';
import { ResearchSite, researchSites, researchUrl, websiteUrl } from './research-links';
import { arrangeLike, moveKey } from './list-order';
import { WeekRange, weekRange } from './week-range';
import { formatIndiaDate, formatMoney, indiaApiSymbol, timestamp } from './profile-values';
import { sortRows } from './table-sorting';
import { clearStoredFavorites, readStoredFavorites } from './stored-favorites';
import { applyIndiaMarketRow, indiaMarketErrorMessage, indiaSymbols } from './india-market-data';
import { applyUsMarketRow, usMarketErrorMessage, usSymbols } from './us-market-data';
import { StockAnalysisComponent } from './stock-analysis.component';
import { StockSubject } from '../../core/models/stock-analysis.models';

const DEFAULT_COLUMN_KEYS: WatchlistColumnKey[] = ['symbol', 'name', 'assetType', 'price', 'change', 'trend'];
const FAVORITES_LIST_ID = '__favorites__';
/** Default table order whenever a watchlist is opened: market capitalization, highest first. */
const DEFAULT_SORT_COLUMN: WatchlistColumnKey = 'marketCap';
const DEFAULT_SORT_DIRECTION: 'asc' | 'desc' = 'desc';
/** Name of the USA watchlist shown first in the dropdown and preselected on load (matched case-insensitively). */
const DEFAULT_US_WATCHLIST_NAME = 'TOP';
const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024;
/** "Add stocks" type-ahead (NSE on India, Nasdaq Trader on US): wait this long after the last keystroke, then ask for this many matches. */
const SYMBOL_SEARCH_DEBOUNCE_MS = 250;
const SYMBOL_SUGGESTION_LIMIT = 20;
/**
 * Fallback for India tickers missing from NSE's ETF list (old or renamed symbols): ends in ETF or BEES, or starts
 * with SETF (AXISBNKETF, NIFTYBEES, SETFGOLD). Anchored so stocks such as JETFREIGHT are not caught.
 */
const INDIA_ETF_SYMBOL_PATTERN = /(ETF|BEES)$|^SETF/;

@Component({
  selector: 'app-watchlists',
  standalone: true,
  // Angular 22 defaults components to OnPush. This component updates plain fields from HTTP callbacks
  // (watchlists, selection, profile data), so it must be checked eagerly or the view only refreshes on a click.
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, ShellComponent, StockAnalysisComponent],
  template: `
    <app-shell>
      <div class="page-shell watchlists-page">
        <div class="page-header">
          <div>
            <h1>{{ selectedMarket === 'US' ? 'US Watchlist' : 'India Watchlist' }}</h1>
            <p>Monitor {{ selectedMarket === 'US' ? 'US' : 'India' }} assets in your watchlists.</p>
          </div>
          <span class="sample-note">{{ marketDataNote }} Informational only, not investment advice.</span>
        </div>

        <section class="card watchlist-panel">
          <div class="toolbar">
            <div class="actions">
              <input #fileInput class="file-input" type="file" accept=".csv,text/csv"
                aria-label="Choose watchlist CSV to import" [disabled]="isImporting" (change)="importCsv($event)">
              <button class="tool-button icon-only tone-teal" type="button" [disabled]="isImporting" (click)="fileInput.click()"
                [title]="isImporting ? 'Importing…' : 'Import CSV'" [attr.aria-label]="isImporting ? 'Importing the CSV' : 'Import CSV'">
                <svg class="button-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/></svg>
              </button>
              <button class="tool-button icon-only tone-purple" type="button" [disabled]="isExporting" (click)="exportCsv()"
                [title]="isExporting ? 'Exporting…' : 'Export CSV'" [attr.aria-label]="isExporting ? 'Exporting the CSV' : 'Export CSV'">
                <svg class="button-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/></svg>
              </button>
              <button class="tool-button tone-amber" type="button" [attr.aria-expanded]="columnsEditorOpen"
                aria-controls="columns-editor" (click)="openColumnEditor()">Edit columns</button>
            </div>
          </div>

          <div class="favorite-strip" aria-label="Favorite watchlists">
            <span class="favorite-label">Favorites</span>
            <button type="button" class="favorite-chip" *ngFor="let watchlist of favoriteWatchlists"
              [class.selected]="selectedWatchlistId === watchlist.id" (click)="selectFavoriteWatchlist(watchlist.id)">
              <span aria-hidden="true">★</span> {{ watchlist.name }}
            </button>
            <span class="favorite-empty" *ngIf="favoriteWatchlists.length === 0">Favorite a watchlist from the dropdown to pin it here.</span>
          </div>

          <div class="modal-backdrop" *ngIf="columnsEditorOpen" (click)="cancelColumnEditor()">
            <section class="columns-modal" id="columns-editor" role="dialog" aria-modal="true"
              aria-labelledby="columns-title" (click)="$event.stopPropagation()" (keydown.escape)="cancelColumnEditor()">
              <header class="modal-header">
                <div>
                  <span class="eyebrow">Table preferences</span>
                  <h2 id="columns-title">Edit columns</h2>
                </div>
                <button type="button" class="modal-close" aria-label="Close column editor" (click)="cancelColumnEditor()">×</button>
              </header>
              <p class="modal-description">Select the columns to show in your watchlist. Changes are applied after saving.</p>
              <button type="button" class="tool-button" (click)="selectProfileColumns()">
                Select all profile fields
              </button>
              <div class="columns-editor">
                <ng-container *ngFor="let group of columnGroups">
                  <strong class="column-group-title">{{ group }}</strong>
                  <label class="column-option" *ngFor="let column of columnsForGroup(group)">
                    <input type="checkbox" [checked]="isDraftColumnVisible(column.key)"
                      (change)="toggleDraftColumn(column.key, $event)">
                    {{ column.label }}
                  </label>
                </ng-container>
              </div>
              <div class="column-order" *ngIf="draftColumnKeys.length">
                <strong class="column-group-title">Selected column order</strong>
                <p id="column-order-help" class="column-order-help">Drag a row by its handle, or focus the handle and press the up or down arrow key (Home or End for the ends).</p>
                <div class="column-order-row" *ngFor="let key of draftColumnKeys; let index = index"
                  [attr.data-column-key]="key" [class.dragging]="key === draggingColumnKey">
                  <button type="button" class="column-drag-handle" [attr.data-move-key]="key"
                    [attr.aria-label]="'Move ' + columnLabel(key) + ', position ' + (index + 1) + ' of ' + draftColumnKeys.length"
                    aria-describedby="column-order-help"
                    (pointerdown)="startColumnDrag($event, key)" (keydown)="moveColumnWithKey($event, key)">⠿</button>
                  <span>{{ columnLabel(key) }}</span>
                </div>
              </div>
              <p class="modal-error" *ngIf="columnEditorMessage" role="status">{{ columnEditorMessage }}</p>
              <footer class="modal-actions">
                <button type="button" class="tool-button" (click)="cancelColumnEditor()">Cancel</button>
                <button type="button" class="save-button" [disabled]="isSavingColumns" (click)="saveColumnPreferences()">
                  {{ isSavingColumns ? 'Saving…' : 'Save columns' }}
                </button>
              </footer>
            </section>
          </div>

          <div class="list-controls">
            <div class="list-select">
              <label id="watchlist-select-label">{{ selectedMarket }} watchlist</label>
              <div class="watchlist-dropdown" (click)="$event.stopPropagation()">
                <button id="watchlist-select" type="button" class="watchlist-select-button"
                  aria-labelledby="watchlist-select-label" [attr.aria-expanded]="watchlistDropdownOpen"
                  aria-haspopup="listbox" (click)="toggleWatchlistDropdown()"
                  (keydown)="openWatchlistDropdownByTyping($event)">
                <span>{{ selectedWatchlist.name }}</span><span class="dropdown-chevron" aria-hidden="true">⌄</span>
                </button>
                <div class="watchlist-menu" *ngIf="watchlistDropdownOpen">
                  <input #watchlistFilterInput type="search" class="watchlist-filter" placeholder="Type to find a watchlist"
                    aria-label="Find a watchlist by name" aria-controls="watchlist-options" autocomplete="off"
                    [value]="watchlistFilter" (input)="watchlistFilter = watchlistFilterInput.value"
                    (keydown.enter)="selectFirstFilteredWatchlist()">
                  <div id="watchlist-options" role="listbox" aria-labelledby="watchlist-select-label">
                  <p class="watchlist-loading" *ngIf="isLoadingWatchlists" role="status">Loading watchlists…</p>
                  <p class="watchlist-loading" role="status"
                    *ngIf="!isLoadingWatchlists && watchlistFilter.trim() && !filteredWatchlists.length && !showFavoritesOption">
                    No watchlist matches "{{ watchlistFilter.trim() }}".
                  </p>
                  <button *ngIf="showFavoritesOption" type="button" class="watchlist-option"
                    [class.active]="isFavoritesList" role="option" [attr.aria-selected]="isFavoritesList"
                    (click)="selectWatchlist(favoritesListId)">
                    <span class="option-name"><span class="favorite-star" aria-hidden="true">★</span> Favorites</span>
                  </button>
                  <div class="watchlist-option-row" *ngFor="let watchlist of filteredWatchlists; trackBy: trackWatchlist"
                    [attr.data-watchlist-id]="watchlist.id" [class.dragging]="watchlist.id === draggingWatchlistId">
                    <button type="button" class="watchlist-drag-handle" [attr.data-move-id]="watchlist.id"
                      [disabled]="!canReorderWatchlists" aria-keyshortcuts="ArrowUp ArrowDown Home End"
                      [attr.title]="canReorderWatchlists ? 'Drag to change the order' : 'Clear the search to change the order'"
                      [attr.aria-label]="'Move ' + watchlist.name"
                      (pointerdown)="startWatchlistDrag($event, watchlist.id)"
                      (keydown)="moveWatchlistWithKey($event, watchlist.id)">⠿</button>
                    <button type="button" class="watchlist-option" [class.active]="selectedWatchlistId === watchlist.id"
                      role="option" [attr.aria-selected]="selectedWatchlistId === watchlist.id"
                      (click)="selectWatchlist(watchlist.id)">
                      <span class="option-name">
                        <span class="favorite-star" *ngIf="isFavoriteWatchlist(watchlist)" aria-hidden="true">★</span>
                        {{ watchlist.name }}
                        <span class="default-badge" *ngIf="isDefaultWatchlist(watchlist)">Default</span>
                      </span>
                    </button>
                    <button type="button" class="dropdown-favorite-button"
                      [class.is-favorite]="isFavoriteWatchlist(watchlist)"
                      [attr.aria-pressed]="isFavoriteWatchlist(watchlist)"
                      [attr.aria-disabled]="isFavoriteUpdating(watchlist) ? 'true' : null"
                      [attr.aria-label]="isFavoriteWatchlist(watchlist) ? 'Remove ' + watchlist.name + ' from favorites' : 'Add ' + watchlist.name + ' to favorites'"
                       (click)="toggleFavoriteWatchlist(watchlist)">{{ isFavoriteWatchlist(watchlist) ? '★' : '☆' }}</button>
                  </div>
                  <button type="button" class="watchlist-option add-watchlist-option" role="option"
                    aria-selected="false" [disabled]="isLoadingWatchlists" (click)="openAddWatchlistDialog()">
                    <span class="option-name"><span aria-hidden="true">＋</span> Add watchlist</span>
                  </button>
                  </div>
                </div>
              </div>
            </div>
            <button type="button" class="add-stocks-button" [disabled]="isFavoritesList"
              (click)="openAddStocksDialog()" aria-haspopup="dialog">
              <span aria-hidden="true">＋</span> Add stocks
            </button>
            <div class="list-summary">
              <strong>{{ selectedWatchlist.items.length }}</strong>
              <span>assets · {{ selectedWatchlist.currency }}</span>
            </div>
          </div>

          <div class="modal-backdrop" *ngIf="addStocksDialogOpen" (click)="closeAddStocksDialog()">
            <section class="columns-modal add-stocks-modal" role="dialog" aria-modal="true"
              aria-labelledby="add-stocks-title" (click)="$event.stopPropagation()" (keydown.escape)="closeAddStocksDialog()">
              <header class="modal-header">
                <div>
                  <span class="eyebrow">{{ selectedWatchlist.name }}</span>
                  <h2 id="add-stocks-title">Add stocks</h2>
                </div>
                <button type="button" class="modal-close" aria-label="Close add stocks dialog" (click)="closeAddStocksDialog()">×</button>
              </header>
              <p class="modal-description">Search by company name or ticker, then add multiple stocks before saving.</p>
              <form class="stock-entry" (submit)="addStockFromInput($event)">
                <label for="stock-search">Stock name or ticker symbol</label>
                <div class="stock-entry-row">
                  <input id="stock-search" name="stockSearch" type="text" autocomplete="off"
                    [placeholder]="selectedMarket === 'India' ? 'e.g. Reliance or RELIANCE' : 'e.g. Apple or AAPL'"
                    [value]="stockSearchText"
                    (input)="updateStockSearch($event)">
                  <button type="submit" class="save-button" [disabled]="!stockSearchText.trim()">Add</button>
                </div>
              </form>
              <p class="suggestion-status" *ngIf="isSearchingSymbols" role="status">Searching {{ symbolListLabel }} symbols…</p>
              <p class="modal-error" *ngIf="symbolSearchMessage && !isSearchingSymbols" role="status">{{ symbolSearchMessage }}</p>
              <p class="suggestion-status" role="status"
                *ngIf="!isSearchingSymbols && !symbolSearchMessage && symbolSearchedQuery
                  && symbolSearchedQuery === stockSearchText.trim() && !stockSuggestions.length">
                No {{ symbolListLabel }} symbols match “{{ symbolSearchedQuery }}”.
              </p>
              <div class="stock-suggestions" *ngIf="stockSuggestions.length">
                <span class="suggestion-label">Matching {{ symbolListLabel }} symbols</span>
                <button type="button" class="suggestion-item" *ngFor="let suggestion of stockSuggestions"
                  (click)="stageStock(suggestion)">
                  <span>
                    <strong>{{ suggestion.symbol }}</strong>
                    <small>{{ suggestion.name }}<ng-container *ngIf="suggestion.assetType === 'ETF'"> · ETF</ng-container></small>
                  </span>
                  <span class="suggestion-add">＋ Add</span>
                </button>
              </div>
              <p class="sample-warning">
                Saved to <strong>{{ selectedWatchlist.name }}</strong> for user {{ currentUserId }}. Market data loads after saving.
              </p>
              <div class="staged-heading"><strong>Stocks to add</strong><span>{{ stagedStocks.length }} selected</span></div>
              <div class="staged-list" *ngIf="stagedStocks.length; else noStagedStocks">
                <div class="staged-row" *ngFor="let stock of stagedStocks; let index = index">
                  <span><strong>{{ stock.symbol }}</strong><small>{{ stock.name }}</small></span>
                  <button type="button" class="remove-staged" [attr.aria-label]="'Remove ' + stock.symbol"
                    (click)="removeStagedStock(index)">Remove</button>
                </div>
              </div>
              <ng-template #noStagedStocks><p class="empty-staged">No stocks added yet.</p></ng-template>
              <p class="modal-error" *ngIf="addStocksMessage" role="status">{{ addStocksMessage }}</p>
              <footer class="modal-actions">
                <button type="button" class="tool-button" (click)="closeAddStocksDialog()">Cancel</button>
                <button type="button" class="save-button" [disabled]="stagedStocks.length === 0 || isSavingStocks"
                  (click)="saveStagedStocks()">
                  {{ isSavingStocks ? 'Saving…' : 'Save ' + stagedStocks.length + ' ' + (stagedStocks.length === 1 ? 'stock' : 'stocks') }}
                </button>
              </footer>
            </section>
          </div>

          <div class="modal-backdrop" *ngIf="addWatchlistDialogOpen" (click)="closeAddWatchlistDialog()">
            <section class="columns-modal create-watchlist-modal" role="dialog" aria-modal="true"
              aria-labelledby="create-watchlist-title" (click)="$event.stopPropagation()" (keydown.escape)="closeAddWatchlistDialog()">
              <header class="modal-header">
                <div>
                  <span class="eyebrow">{{ selectedMarket }} watchlists</span>
                  <h2 id="create-watchlist-title">Create watchlist</h2>
                </div>
                <button type="button" class="modal-close" aria-label="Close create watchlist dialog" (click)="closeAddWatchlistDialog()">×</button>
              </header>
              <p class="modal-description">Create a named list for this market. You can add stocks after saving.</p>
              <form class="stock-entry" (submit)="saveNewWatchlist()">
                <label for="new-watchlist-name">Watchlist name</label>
                <input id="new-watchlist-name" name="watchlistName" type="text" maxlength="40"
                  placeholder="e.g. Long-term ideas" [value]="newWatchlistName"
                  (input)="updateWatchlistName($event)">
              </form>
              <p class="modal-error" *ngIf="newWatchlistMessage" role="status">{{ newWatchlistMessage }}</p>
              <footer class="modal-actions">
                <button type="button" class="tool-button" (click)="closeAddWatchlistDialog()">Cancel</button>
                <button type="button" class="save-button" [disabled]="!newWatchlistName.trim()"
                  (click)="saveNewWatchlist()">Save watchlist</button>
              </footer>
            </section>
          </div>

          <div class="modal-backdrop" *ngIf="descriptionDialogItem" (click)="closeDescriptionDialog()">
            <section class="columns-modal description-modal" role="dialog" aria-modal="true" tabindex="-1" autofocus
              aria-labelledby="company-description-title" (click)="$event.stopPropagation()" (keydown.escape)="closeDescriptionDialog()">
              <header class="modal-header">
                <div>
                  <span class="eyebrow">{{ descriptionDialogItem.symbol }}</span>
                  <h2 id="company-description-title">{{ descriptionDialogItem.name }}</h2>
                </div>
                <button type="button" class="modal-close" aria-label="Close company description"
                  (click)="closeDescriptionDialog()">×</button>
              </header>
              <p class="description-content">{{ descriptionDialogItem.profileData?.['description'] || 'No company description is available.' }}</p>
            </section>
          </div>

          <div class="modal-backdrop" *ngIf="aiDialogSubject" (click)="closeAiDialog()">
            <section class="columns-modal ai-analysis-modal" role="dialog" aria-modal="true" tabindex="-1" autofocus
              aria-labelledby="stock-ai-title" (click)="$event.stopPropagation()" (keydown.escape)="closeAiDialog()">
              <header class="modal-header">
                <div>
                  <span class="eyebrow">{{ aiDialogSubject.symbol }} · {{ aiDialogSubject.market === 'India' ? 'India' : 'United States' }} · AI analysis</span>
                  <h2 id="stock-ai-title">{{ aiDialogSubject.name || aiDialogSubject.symbol }}</h2>
                </div>
                <button type="button" class="modal-close" aria-label="Close AI analysis" (click)="closeAiDialog()">×</button>
              </header>
              <div class="ai-analysis-body"><app-stock-analysis [subject]="aiDialogSubject" /></div>
            </section>
          </div>

          <p class="status-message" role="status" aria-live="polite" *ngIf="tapetidePauseNotice">{{ tapetidePauseNotice }}</p>
          <p class="status-message" role="status" aria-live="polite" *ngIf="statusMessage">{{ statusMessage }}</p>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th *ngFor="let column of visibleColumns" [attr.aria-sort]="ariaSort(column.key)">
                    <button type="button" class="sort-header-button" [class.is-sorted]="sortColumnKey === column.key"
                      [title]="'Sort by ' + column.label" (click)="toggleSort(column.key)">
                      {{ column.label }}
                      <span class="sort-indicator" aria-hidden="true">{{ sortIndicator(column.key) }}</span>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of sortedItems" [class.etf-row]="isEtf(item)">
                  <td *ngFor="let column of visibleColumns" [ngSwitch]="column.key">
                    <ng-container *ngSwitchCase="'name'">
                      <a *ngIf="companyWebsite(item) as website; else plainName" class="company-link" [href]="website"
                        target="_blank" rel="noopener noreferrer" [title]="website"
                        [attr.aria-label]="'Open the ' + item.name + ' website in a new tab'">{{ item.name }}</a>
                      <ng-template #plainName><span>{{ item.name }}</span></ng-template>
                    </ng-container>
                    <span *ngSwitchCase="'symbol'" class="symbol-cell">
                      <strong>{{ item.symbol }}</strong>
                      <span class="etf-tag" *ngIf="isEtf(item)" title="Exchange-traded fund">ETF</span>
                      <button type="button" class="star-symbol-button"
                        [class.is-favorite]="isFavoriteSymbol(item)"
                        [attr.aria-pressed]="isFavoriteSymbol(item)"
                        [attr.aria-label]="isFavoriteSymbol(item) ? 'Remove ' + item.symbol + ' from favorites' : 'Add ' + item.symbol + ' to favorites'"
                        (click)="toggleFavoriteSymbol(item)">{{ isFavoriteSymbol(item) ? '★' : '☆' }}</button>
                      <button type="button" class="delete-symbol-button" *ngIf="canDeleteStocks"
                        [disabled]="deletingSymbols.has(item.symbol)"
                        [attr.aria-label]="'Remove ' + item.symbol + ' from ' + selectedWatchlist.name"
                        [title]="'Remove ' + item.symbol + ' from ' + selectedWatchlist.name"
                        (click)="removeStock(item)">
                        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor"
                          stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>
                        </svg>
                      </button>
                    </span>
                    <span *ngSwitchCase="'price'">{{ item.price === undefined ? '—' : (item.price | currency:selectedWatchlist.currency:'symbol':'1.2-2') }}</span>
                    <span *ngSwitchCase="'change'" [ngClass]="item.change === undefined ? '' : item.change >= 0 ? 'text-success' : 'text-danger'">
                      {{ item.change === undefined ? '—' : (item.change > 0 ? '+' : '') + (item.change | number:'1.2-2') + '%' }}
                    </span>
                    <span *ngSwitchCase="'marketCap'">{{ formatMarketCap(getColumnValue(item, column.key)) }}</span>
                    <ng-container *ngSwitchCase="'week52Range'">
                      <span *ngIf="weekRange(item) as range; else noWeekRange" class="week-range" role="img"
                        [attr.aria-label]="range.description" [title]="range.description">
                        <span class="range-bar">
                          <span class="range-end low"></span><span class="range-end high"></span>
                          <span class="range-dot" [style.left.%]="range.percent"></span>
                        </span>
                        <span class="range-values" aria-hidden="true">
                          <span class="low">{{ range.low | number:'1.2-2' }}</span>
                          <span class="high">{{ range.high | number:'1.2-2' }}</span>
                        </span>
                      </span>
                      <ng-template #noWeekRange>—</ng-template>
                    </ng-container>
                    <span *ngSwitchCase="'trend'" class="badge"
                      [ngClass]="item.trend === 'Bullish' ? 'up' : item.trend === 'Bearish' ? 'down' : 'neutral'">{{ item.trend ?? '—' }}</span>
                    <span *ngSwitchCase="'description'" class="description-actions">
                      <button *ngIf="!isEtf(item)" type="button" class="description-view-button icon-only tone-blue"
                        [disabled]="!item.profileData?.['description']" title="View description"
                        [attr.aria-label]="'View description for ' + item.name"
                        (click)="openDescriptionDialog(item)"><svg viewBox="0 0 24 24" width="16" height="16" fill="none"
                          stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/>
                          <path d="M14 3v5h5M9 13h6M9 17h6"/></svg></button>
                      <button *ngIf="!isEtf(item)" type="button" class="description-view-button icon-only tone-purple ai-analysis-button"
                        title="AI analysis (Gemini or Groq)" [attr.aria-label]="'AI analysis of ' + item.name"
                        (click)="openAiDialog(item)"><svg viewBox="0 0 24 24" width="16" height="16" fill="none"
                          stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>
                          <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg></button>
                      <a *ngFor="let site of researchSitesFor(item)" class="site-icon-link"
                        [href]="researchUrl(site, item)" target="_blank" rel="noopener noreferrer"
                        [title]="site.name"
                        [attr.aria-label]="'Open ' + item.symbol + ' on ' + site.name + ' in a new tab'"><img [src]="site.icon" alt="" width="18" height="18"></a>
                    </span>
                    <span *ngSwitchDefault>{{ formatCell(item, column.key) }}</span>
                  </td>
                </tr>
                <tr *ngIf="sortedItems.length === 0">
                  <td [attr.colspan]="visibleColumns.length" class="empty-state">
                    {{ isLoadingWatchlists ? 'Loading watchlist items…' : 'No assets in this watchlist.' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

        </section>
      </div>
    </app-shell>
  `,
})
export class WatchlistsComponent implements OnDestroy {
  readonly availableColumns = WATCHLIST_COLUMNS;
  readonly columnGroups = [...new Set(this.availableColumns.map((column) => column.group))];
  /** Columns shown in the table, in order. Always taken from the user's saved preferences (or the defaults). */
  visibleColumnKeys: WatchlistColumnKey[] = [...DEFAULT_COLUMN_KEYS];
  draftColumnKeys: WatchlistColumnKey[] = [];
  watchlists: WatchlistGroup[] = [];
  /** Watchlist IDs with a favorite PATCH in flight, so a double click cannot send conflicting updates. */
  private readonly favoriteUpdatesInFlight = new Set<string>();
  /** The watchlist being dragged in the dropdown. */
  draggingWatchlistId: string | null = null;
  private endWatchlistDrag: ((keep: boolean) => void) | null = null;
  /** The ids in the order the backend has saved (or listed) them; the dropdown goes back to it when saving fails. */
  private savedWatchlistOrder: string[] = [];
  private watchlistOrderSubscription?: Subscription;
  private favoriteSymbolsByMarket: Record<WatchlistMarket, Set<string>> = { US: new Set(), India: new Set() };
  /** Stocks with a favorite request in flight, so a double click cannot send conflicting updates. */
  private readonly favoriteSymbolsInFlight = new Set<string>();
  selectedMarket: WatchlistMarket = 'US';
  selectedWatchlistId = '';
  watchlistDropdownOpen = false;
  /** Text typed in the watchlist dropdown's filter box; matches watchlist names case-insensitively. */
  watchlistFilter = '';
  columnsEditorOpen = false;
  descriptionDialogItem: WatchlistItem | null = null;
  /** The stock whose AI analysis popup is open; built once on open so the popup does not reload on a price refresh. */
  aiDialogSubject: StockSubject | null = null;
  addStocksDialogOpen = false;
  stockSearchText = '';
  stagedStocks: WatchlistItem[] = [];
  addStocksMessage = '';
  isSavingStocks = false;
  /** India stocks with a delete request in flight, so a double click cannot send two deletes. */
  readonly deletingSymbols = new Set<string>();
  /** India: bare NSE symbols of every listed ETF, loaded once from folio-market-feed-svc. */
  private indiaEtfSymbols = new Set<string>();
  /** US ETF tickers from the Nasdaq Trader directory, with '.' and '-' class separators both stored. */
  private usEtfSymbols = new Set<string>();
  readonly currentUserId = environment.currentUserId;
  /** NSE (India) or US symbol-directory matches for the text in the Add stocks search box. */
  symbolSuggestions: WatchlistItem[] = [];
  isSearchingSymbols = false;
  symbolSearchMessage = '';
  /** Query whose results are in symbolSuggestions, so "no matches" is shown only for a finished search. */
  symbolSearchedQuery = '';
  private readonly symbolSearchText$ = new Subject<string>();
  private readonly symbolSearchSubscription: Subscription;
  addWatchlistDialogOpen = false;
  newWatchlistName = '';
  newWatchlistMessage = '';
  columnEditorMessage = '';
  /** The selected column being dragged in the column editor. */
  draggingColumnKey: WatchlistColumnKey | null = null;
  private endColumnDrag: ((keep: boolean) => void) | null = null;
  isSavingColumns = false;
  /** The selected list's market data, including the checks while the service refreshes it. */
  private marketSubscription?: Subscription;
  private tapetideStatusSubscription?: Subscription;
  /** The last progress note about market data, so it can be replaced or cleared without touching other messages. */
  private marketNote = '';
  /** Null until GET /api/india/tapetide/status answers; available=false while the backend has paused Tapetide. */
  tapetideStatus: TapetideStatus | null = null;
  /** Every watchlist opens sorted by market cap, largest first (T → B → M); header clicks can change it. */
  sortColumnKey: WatchlistColumnKey | null = DEFAULT_SORT_COLUMN;
  sortDirection: 'asc' | 'desc' = DEFAULT_SORT_DIRECTION;
  /** Only the newest column-preferences request may update the table, so a slow older response cannot win. */
  private columnPreferencesRequestId = 0;
  statusMessage = '';
  isImporting = false;
  isExporting = false;
  isLoadingProfiles = false;
  isLoadingWatchlists = false;
  private watchlistRequestId = 0;
  readonly favoritesListId = FAVORITES_LIST_ID;

  constructor(
    route: ActivatedRoute,
    private readonly watchlistImportService: WatchlistImportService,
    private readonly watchlistExportService: WatchlistExportService,
    private readonly watchlistsService: WatchlistsService,
    private readonly usMarketService: UsMarketService,
    private readonly indiaMarketService: IndiaMarketService,
    private readonly tapetideProfileService: TapetideProfileService,
    private readonly nseSymbolsService: NseSymbolsService,
    private readonly usSymbolsService: UsSymbolsService,
    private readonly columnPreferencesService: WatchlistColumnPreferencesService,
    private readonly host: ElementRef<HTMLElement>,
  ) {
    // Each route (/watchlists/us, /watchlists/india) fixes the market for its page.
    this.selectedMarket = route.snapshot.data['market'] === 'India' ? 'India' : 'US';
    this.loadWatchlists(this.selectedMarket);
    this.symbolSearchSubscription = this.watchSymbolSearch();
    if (this.selectedMarket === 'India') {
      this.loadIndiaEtfSymbols();
    } else {
      this.loadUsEtfSymbols();
    }
  }

  get selectedWatchlist(): WatchlistGroup {
    if (this.isFavoritesList) {
      const favoriteSymbols = this.favoriteSymbolsByMarket[this.selectedMarket];
      return {
        id: FAVORITES_LIST_ID,
        name: 'Favorites',
        market: this.selectedMarket,
        currency: this.selectedMarket === 'US' ? 'USD' : 'INR',
        items: this.watchlists.flatMap((watchlist) => watchlist.items)
          .filter((item, index, items) => favoriteSymbols.has(item.symbol)
            && items.findIndex((candidate) => candidate.symbol === item.symbol) === index),
      };
    }
    return this.watchlists.find((watchlist) => watchlist.id === this.selectedWatchlistId)
      ?? this.watchlists[0]
      ?? {
        id: '',
        name: this.isLoadingWatchlists ? 'Loading watchlists…' : 'No watchlists',
        market: this.selectedMarket,
        currency: this.selectedMarket === 'US' ? 'USD' : 'INR',
        items: [],
      };
  }

  get favoriteWatchlists(): WatchlistGroup[] {
    return this.watchlists.filter((watchlist) => this.isFavoriteWatchlist(watchlist));
  }

  get hasFavoriteSymbols(): boolean {
    return this.favoriteSymbolsByMarket[this.selectedMarket].size > 0;
  }

  get isFavoritesList(): boolean {
    return this.selectedWatchlistId === FAVORITES_LIST_ID;
  }

  get visibleColumns(): WatchlistColumn[] {
    return this.visibleColumnKeys
      .map((key) => this.availableColumns.find((column) => column.key === key))
      .filter((column): column is WatchlistColumn => column !== undefined);
  }

  /** Every item of the selected watchlist, in the current sort order; the table shows them all on one page. */
  get sortedItems(): WatchlistItem[] {
    const sorted = this.sortByColumn(this.selectedWatchlist.items);
    // India: ETFs always come after the stocks, each group keeping the column sort.
    if (this.selectedMarket !== 'India') {
      return sorted;
    }
    return [...sorted.filter((item) => !this.isEtf(item)), ...sorted.filter((item) => this.isEtf(item))];
  }

  /**
   * True for ETFs. India: NSE's ETF list, a Tapetide stock type of ETF, or (for tickers NSE no longer lists) an
   * ETF-style ticker name. US: the Nasdaq Trader ETF list or FMP's isEtf flag (shown as Asset type ETF).
   */
  isEtf(item: WatchlistItem): boolean {
    if (this.selectedMarket !== 'India') {
      return this.usEtfSymbols.has(item.symbol.toUpperCase()) || item.assetType?.toUpperCase() === 'ETF';
    }
    const symbol = indiaApiSymbol(item.symbol);
    return this.indiaEtfSymbols.has(symbol)
      || item.assetType?.toUpperCase() === 'ETF'
      || INDIA_ETF_SYMBOL_PATTERN.test(symbol);
  }

  private loadIndiaEtfSymbols(): void {
    this.nseSymbolsService.listEtfs().subscribe({
      next: (etfs) => {
        this.indiaEtfSymbols = new Set(etfs.map((etf) => etf.symbol.toUpperCase()));
      },
      error: (error: unknown) => {
        console.error('[NSE] Could not load the ETF list; ETF rows are detected from ticker names only', error);
        this.statusMessage = 'Could not load the NSE ETF list, so some ETF rows may not be marked or moved to the bottom.';
      },
    });
  }

  private loadUsEtfSymbols(): void {
    this.usSymbolsService.listEtfs().subscribe({
      next: (etfs) => {
        // The directory writes share classes as BRK.B; watchlists may hold BRK-B, so keep both spellings.
        this.usEtfSymbols = new Set(etfs.flatMap((etf) => {
          const symbol = etf.symbol.toUpperCase();
          return [symbol, symbol.replace(/\./g, '-')];
        }));
      },
      error: (error: unknown) => {
        console.error('[US symbols] Could not load the ETF list; ETF rows are detected from company profiles only', error);
        this.statusMessage = 'Could not load the US ETF list, so some ETF rows may not be marked.';
      },
    });
  }

  private resetSortToMarketCap(): void {
    this.sortColumnKey = DEFAULT_SORT_COLUMN;
    this.sortDirection = DEFAULT_SORT_DIRECTION;
  }

  /** Header click cycles: ascending → descending → unsorted. */
  toggleSort(key: WatchlistColumnKey): void {
    if (this.sortColumnKey !== key) {
      this.sortColumnKey = key;
      this.sortDirection = 'asc';
    } else if (this.sortDirection === 'asc') {
      this.sortDirection = 'desc';
    } else {
      this.sortColumnKey = null;
    }
  }

  sortIndicator(key: WatchlistColumnKey): string {
    if (this.sortColumnKey !== key) {
      return '↕';
    }
    return this.sortDirection === 'asc' ? '▲' : '▼';
  }

  ariaSort(key: WatchlistColumnKey): 'ascending' | 'descending' | 'none' {
    if (this.sortColumnKey !== key) {
      return 'none';
    }
    return this.sortDirection === 'asc' ? 'ascending' : 'descending';
  }

  get stockSuggestions(): WatchlistItem[] {
    return this.symbolSuggestions.filter((item) => !this.isAlreadyAdded(item.symbol));
  }

  /** Name of the symbol list searched by the Add stocks dialog. */
  get symbolListLabel(): string {
    return this.selectedMarket === 'India' ? 'NSE' : 'US';
  }

  /** Focuses the filter box each time the dropdown opens, so the user can type straight away. */
  @ViewChild('watchlistFilterInput')
  set watchlistFilterInput(input: ElementRef<HTMLInputElement> | undefined) {
    input?.nativeElement.focus();
  }

  /** Watchlists of this page whose name contains the filter text (all of them when it is empty). */
  get filteredWatchlists(): WatchlistGroup[] {
    const filter = this.watchlistFilter.trim().toLowerCase();
    return filter ? this.watchlists.filter((list) => list.name.toLowerCase().includes(filter)) : this.watchlists;
  }

  /** The Favorites entry stays visible while it matches the filter. */
  get showFavoritesOption(): boolean {
    const filter = this.watchlistFilter.trim().toLowerCase();
    return this.hasFavoriteSymbols && (!filter || 'favorites'.includes(filter));
  }

  toggleWatchlistDropdown(): void {
    this.watchlistDropdownOpen = !this.watchlistDropdownOpen;
    this.watchlistFilter = '';
  }

  trackWatchlist(_index: number, watchlist: WatchlistGroup): string {
    return watchlist.id;
  }

  /** Dragging a row of a filtered list would be ambiguous, so the handles wait until the search is cleared. */
  get canReorderWatchlists(): boolean {
    return !this.isLoadingWatchlists && !this.watchlistFilter.trim() && this.watchlists.length > 1;
  }

  /** The mouse, pen or finger drags a watchlist by its handle; Escape puts it back. */
  startWatchlistDrag(event: PointerEvent, id: string): void {
    if (event.button !== 0 || !this.canReorderWatchlists || this.endWatchlistDrag) {
      return;
    }
    // Keeps the page from selecting text or scrolling under the pointer.
    event.preventDefault();
    const before = this.watchlists;
    const move = (moved: PointerEvent) => this.dragWatchlistTo(id, moved.clientY);
    const drop = () => this.endWatchlistDrag?.(true);
    const cancel = () => this.endWatchlistDrag?.(false);
    const escape = (pressed: KeyboardEvent) => {
      if (pressed.key === 'Escape') {
        // The first press only cancels the drag; it does not also close the dropdown.
        pressed.stopPropagation();
        cancel();
      }
    };
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', drop);
    globalThis.addEventListener('pointercancel', cancel);
    globalThis.addEventListener('keydown', escape, true);
    this.draggingWatchlistId = id;
    this.endWatchlistDrag = (keep) => {
      globalThis.removeEventListener('pointermove', move);
      globalThis.removeEventListener('pointerup', drop);
      globalThis.removeEventListener('pointercancel', cancel);
      globalThis.removeEventListener('keydown', escape, true);
      this.endWatchlistDrag = null;
      this.draggingWatchlistId = null;
      if (!keep) {
        this.watchlists = before;
      } else if (before !== this.watchlists) {
        this.saveWatchlistOrder();
      }
    };
  }

  /** Arrow keys, Home and End move the focused handle's watchlist and save the new order. */
  moveWatchlistWithKey(event: KeyboardEvent, id: string): void {
    const ids = this.watchlists.map((watchlist) => watchlist.id);
    const place = ids.indexOf(id);
    const target = { ArrowUp: place - 1, ArrowDown: place + 1, Home: 0, End: ids.length - 1 }[event.key];
    if (target === undefined || !this.canReorderWatchlists || this.endWatchlistDrag) {
      return;
    }
    // The keys move the watchlist instead of scrolling the menu.
    event.preventDefault();
    if (target !== place && target >= 0 && target < ids.length) {
      this.watchlists = arrangeLike(this.watchlists, moveKey(ids, id, target), (watchlist) => watchlist.id);
      this.statusMessage = `${this.watchlists[target].name}: place ${target + 1} of ${ids.length}.`;
      this.saveWatchlistOrder();
      // Moving the row in the page can drop the keyboard focus.
      setTimeout(() => this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-move-id="${id}"]`)?.focus());
    }
  }

  /** Puts the dragged watchlist before the first other row whose middle is below the pointer. */
  private dragWatchlistTo(id: string, pointerY: number): void {
    const ids = this.watchlists.map((watchlist) => watchlist.id);
    const place = ids.filter((other) => {
      if (other === id) {
        return false;
      }
      const box = this.host.nativeElement.querySelector(`[data-watchlist-id="${other}"]`)?.getBoundingClientRect();
      return box && box.top + box.height / 2 < pointerY;
    }).length;
    if (place !== ids.indexOf(id)) {
      this.watchlists = arrangeLike(this.watchlists, moveKey(ids, id, place), (watchlist) => watchlist.id);
    }
  }

  /** Saves the order shown; the latest order wins. If saving fails, the dropdown goes back to the saved order. */
  private saveWatchlistOrder(): void {
    this.watchlistOrderSubscription?.unsubscribe();
    const ids = this.watchlists.map((watchlist) => watchlist.id);
    this.watchlistOrderSubscription = this.watchlistsService
      .saveWatchlistOrder(this.selectedMarket, ids, environment.currentUserId).subscribe({
        next: () => {
          this.savedWatchlistOrder = ids;
        },
        error: (error: unknown) => {
          console.error('[Watchlists] Failed to save the watchlist order', error);
          this.watchlists = arrangeLike(this.watchlists, this.savedWatchlistOrder, (watchlist) => watchlist.id);
          this.statusMessage = 'The new watchlist order could not be saved.';
        },
      });
  }

  /** Typing a letter or digit on the closed dropdown opens it with that text already in the filter box. */
  openWatchlistDropdownByTyping(event: KeyboardEvent): void {
    if (this.watchlistDropdownOpen || event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey
      || !event.key.trim()) {
      return;
    }
    event.preventDefault();
    this.watchlistFilter = event.key;
    this.watchlistDropdownOpen = true;
  }

  /** Enter in the filter box opens the first match (Favorites first when it matches). */
  selectFirstFilteredWatchlist(): void {
    const first = this.showFavoritesOption ? this.favoritesListId : this.filteredWatchlists[0]?.id;
    if (first) {
      this.selectWatchlist(first);
    }
  }

  selectWatchlist(id: string): void {
    this.selectedWatchlistId = id;
    this.resetSortToMarketCap();
    this.watchlistDropdownOpen = false;
    this.statusMessage = '';
    this.loadMarketData();
  }

  selectFavoriteWatchlist(id: string): void {
    this.selectedWatchlistId = id;
    this.resetSortToMarketCap();
    this.statusMessage = '';
    this.loadMarketData();
  }

  isFavoriteWatchlist(watchlist: WatchlistGroup): boolean {
    return watchlist.isFavorite === true;
  }

  isFavoriteUpdating(watchlist: WatchlistGroup): boolean {
    return this.favoriteUpdatesInFlight.has(watchlist.id);
  }

  /**
   * Star click: saves the new value with PATCH /api/v1/watchlists/{id}/favorite (USA and India).
   * The star flips immediately and is reverted if the request fails.
   */
  toggleFavoriteWatchlist(watchlist: WatchlistGroup): void {
    if (!watchlist.id || this.favoriteUpdatesInFlight.has(watchlist.id)) {
      return;
    }
    const isFavorite = !this.isFavoriteWatchlist(watchlist);
    this.favoriteUpdatesInFlight.add(watchlist.id);
    this.setWatchlistFavoriteLocally(watchlist.id, isFavorite);
    this.watchlistsService.setFavorite(watchlist.id, isFavorite, environment.currentUserId).subscribe({
      next: (saved) => {
        this.favoriteUpdatesInFlight.delete(watchlist.id);
        this.setWatchlistFavoriteLocally(watchlist.id, saved.isFavorite === true);
        this.statusMessage = saved.isFavorite
          ? `${watchlist.name} added to favorites.`
          : `${watchlist.name} removed from favorites.`;
      },
      error: (error: unknown) => {
        this.favoriteUpdatesInFlight.delete(watchlist.id);
        this.setWatchlistFavoriteLocally(watchlist.id, !isFavorite);
        console.error('[Watchlists] Failed to update favorite', error);
        this.statusMessage = error instanceof HttpErrorResponse && error.status !== 0
          ? `Could not update favorite for ${watchlist.name} (HTTP ${error.status}).`
          : 'Unable to reach the watchlist service. The favorite was not saved.';
      },
    });
  }

  private setWatchlistFavoriteLocally(watchlistId: string, isFavorite: boolean): void {
    // The row keeps its place: the dropdown must not jump under the pointer, and the user's own order wins.
    this.watchlists = this.watchlists.map((list) => list.id === watchlistId ? { ...list, isFavorite } : list);
  }

  isDefaultWatchlist(watchlist: WatchlistGroup): boolean {
    return watchlist.market === 'US'
      && watchlist.name.trim().toUpperCase() === DEFAULT_US_WATCHLIST_NAME;
  }

  openAddStocksDialog(): void {
    if (this.isFavoritesList) {
      this.statusMessage = 'Select a watchlist before adding stocks.';
      return;
    }
    this.stockSearchText = '';
    this.stagedStocks = [];
    this.addStocksMessage = '';
    this.resetSymbolSearch();
    this.addStocksDialogOpen = true;
  }

  closeAddStocksDialog(): void {
    if (this.isSavingStocks) {
      return;
    }
    this.addStocksDialogOpen = false;
    this.addStocksMessage = '';
    this.resetSymbolSearch();
  }

  updateStockSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.stockSearchText = event.target.value;
      this.addStocksMessage = '';
      this.symbolSearchText$.next(this.stockSearchText);
    }
  }

  addStockFromInput(event: Event): void {
    event.preventDefault();
    const query = this.stockSearchText.trim();
    if (!query) {
      return;
    }
    const match = this.symbolSuggestions.find((item) => item.symbol.toLowerCase() === query.toLowerCase())
      ?? this.watchlists.flatMap((watchlist) => watchlist.items)
      .find((item) => item.symbol.toLowerCase() === query.toLowerCase()
        || item.name.toLowerCase() === query.toLowerCase());
    if (match) {
      this.stageStock(match);
      return;
    }
    const symbol = query.toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9.&$-]{1,15}$/.test(symbol)) {
      this.addStocksMessage = 'Enter a ticker symbol or choose a matching asset from the suggestions.';
      return;
    }
    if (this.isAlreadyAdded(symbol)) {
      this.addStocksMessage = `${symbol} is already in this watchlist or the pending list.`;
      return;
    }
    this.stageStock({
      symbol,
      name: symbol,
      price: 0,
      change: 0,
      trend: 'Neutral',
      assetType: 'Stock',
      sector: '—',
      volume: '—',
    });
  }

  stageStock(item: WatchlistItem): void {
    if (this.isAlreadyAdded(item.symbol)) {
      this.addStocksMessage = `${item.symbol} is already in this watchlist or the pending list.`;
      return;
    }
    this.stagedStocks = [...this.stagedStocks, { ...item }];
    this.stockSearchText = '';
    this.addStocksMessage = '';
    this.resetSymbolSearch();
  }

  /** True when the symbol is in the open watchlist or the pending list (India ignores a .NS/.BO suffix). */
  private isAlreadyAdded(symbol: string): boolean {
    const key = this.symbolKey(symbol);
    return [...this.selectedWatchlist.items, ...this.stagedStocks].some((item) => this.symbolKey(item.symbol) === key);
  }

  private symbolKey(symbol: string): string {
    return this.selectedMarket === 'India' ? indiaApiSymbol(symbol) : symbol;
  }

  /**
   * Type-ahead: debounces the search box, calls GET /api/india/nse/symbols (India) or /api/us/nasdaq/symbols (US),
   * and drops any response
   * that is no longer for the current text (switchMap also cancels the superseded request).
   */
  private watchSymbolSearch(): Subscription {
    return this.symbolSearchText$.pipe(
      map((text) => text.trim()),
      debounceTime(SYMBOL_SEARCH_DEBOUNCE_MS),
      distinctUntilChanged(),
      switchMap((query) => {
        if (!query) {
          return of({ query, items: [] as WatchlistItem[], error: '' });
        }
        this.isSearchingSymbols = true;
        const search: Observable<WatchlistItem[]> = this.selectedMarket === 'India'
          ? this.nseSymbolsService.search(query, SYMBOL_SUGGESTION_LIMIT)
            .pipe(map((symbols) => symbols.map((symbol) => this.nseSymbolToItem(symbol))))
          : this.usSymbolsService.search(query, SYMBOL_SUGGESTION_LIMIT)
            .pipe(map((symbols) => symbols.map((symbol) => this.usSymbolToItem(symbol))));
        return search.pipe(
          map((items) => ({ query, items, error: '' })),
          catchError((error: unknown) => {
            console.error(`[${this.symbolListLabel} symbols] Search failed for "${query}"`, error);
            return of({ query, items: [] as WatchlistItem[], error: this.symbolSearchErrorMessage(error) });
          }),
        );
      }),
    ).subscribe(({ query, items, error }) => {
      this.isSearchingSymbols = false;
      if (query !== this.stockSearchText.trim()) {
        return;
      }
      this.symbolSuggestions = items;
      this.symbolSearchMessage = error;
      this.symbolSearchedQuery = error ? '' : query;
    });
  }

  private resetSymbolSearch(): void {
    this.symbolSuggestions = [];
    this.symbolSearchMessage = '';
    this.symbolSearchedQuery = '';
    this.isSearchingSymbols = false;
    this.symbolSearchText$.next('');
  }

  private nseSymbolToItem(symbol: NseSymbol): WatchlistItem {
    return {
      symbol: symbol.symbol,
      name: symbol.name?.trim() || symbol.symbol,
      price: 0,
      change: 0,
      trend: 'Neutral',
      assetType: symbol.type === 'ETF' ? 'ETF' : 'Stock',
      sector: '—',
      volume: '—',
    };
  }

  private usSymbolToItem(symbol: UsSymbol): WatchlistItem {
    return {
      symbol: symbol.symbol,
      name: symbol.name?.trim() || symbol.symbol,
      assetType: symbol.type === 'ETF' ? 'ETF' : 'Stock',
    };
  }

  private symbolSearchErrorMessage(error: unknown): string {
    const label = this.symbolListLabel;
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return `Could not reach the market data service (folio-market-feed-svc on port 8082) to search ${label} symbols.`;
      }
      if (error.status === 503) {
        const syncPath = this.selectedMarket === 'India' ? '/api/india/nse/sync' : '/api/us/nasdaq/sync';
        return `The ${label} symbol list has not been downloaded yet. Run POST ${syncPath} on folio-market-feed-svc.`;
      }
      return `${label} symbol search failed (HTTP ${error.status}). You can still type a ticker and press Add.`;
    }
    return `${label} symbol search failed. You can still type a ticker and press Add.`;
  }

  removeStagedStock(index: number): void {
    this.stagedStocks = this.stagedStocks.filter((_, itemIndex) => itemIndex !== index);
  }

  openAddWatchlistDialog(): void {
    this.watchlistDropdownOpen = false;
    this.newWatchlistName = '';
    this.newWatchlistMessage = '';
    this.addWatchlistDialogOpen = true;
  }

  closeAddWatchlistDialog(): void {
    this.addWatchlistDialogOpen = false;
    this.newWatchlistMessage = '';
  }

  updateWatchlistName(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.newWatchlistName = event.target.value;
      this.newWatchlistMessage = '';
    }
  }

  saveNewWatchlist(): void {
    const name = this.newWatchlistName.trim();
    if (!name) {
      this.newWatchlistMessage = 'Enter a name for the watchlist.';
      return;
    }
    if (this.watchlists.some((watchlist) => watchlist.name.toLowerCase() === name.toLowerCase())) {
      this.newWatchlistMessage = 'A watchlist with this name already exists for the selected market.';
      return;
    }
    const newWatchlist: WatchlistGroup = {
      id: `custom-${Date.now()}`,
      name,
      market: this.selectedMarket,
      currency: this.selectedMarket === 'US' ? 'USD' : 'INR',
      items: [],
    };
    this.watchlists = [...this.watchlists, newWatchlist];
    this.selectedWatchlistId = newWatchlist.id;
    this.addWatchlistDialogOpen = false;
    this.newWatchlistMessage = '';
    this.statusMessage = `${name} added in this session. This backend currently only supports loading and importing watchlists.`;
  }

  saveStagedStocks(): void {
    if (this.isFavoritesList || this.stagedStocks.length === 0 || this.isSavingStocks) {
      return;
    }
    this.saveStagedStocksToServer();
  }

  /**
   * Saves the pending stocks to the selected watchlist in the database (all or none), then adds the saved rows
   * to the table and loads their market data. On failure the dialog stays open.
   */
  private saveStagedStocksToServer(): void {
    const watchlist = this.selectedWatchlist;
    if (!/^\d+$/.test(watchlist.id)) {
      this.addStocksMessage = 'This watchlist exists only in this session, so stocks cannot be saved to it.';
      return;
    }
    // The name column holds 160 characters; a few US security names are longer.
    const items = this.stagedStocks.map((stock) => ({ symbol: stock.symbol, name: stock.name.slice(0, 160) }));
    const market = this.selectedMarket;
    this.isSavingStocks = true;
    this.addStocksMessage = '';
    this.watchlistsService.addItems(market, watchlist.id, items, environment.currentUserId).subscribe({
      next: (saved) => {
        this.isSavingStocks = false;
        this.watchlists = this.watchlists.map((list) => list.id !== watchlist.id ? list : {
          ...list,
          items: [...list.items, ...saved.map((item) => ({ symbol: item.symbol, name: item.name }))],
        });
        this.stagedStocks = [];
        this.addStocksDialogOpen = false;
        this.resetSymbolSearch();
        this.statusMessage = `${saved.length} ${saved.length === 1 ? 'stock' : 'stocks'} saved to ${watchlist.name}.`;
        this.loadMarketData();
      },
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to save stocks to ${market} watchlist ${watchlist.id}`, error);
        this.isSavingStocks = false;
        this.addStocksMessage = this.saveStocksErrorMessage(error);
      },
    });
  }

  private saveStocksErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const serverMessage = typeof error.error?.message === 'string' ? error.error.message : '';
      if (error.status === 0) {
        return 'Could not reach the watchlist service (folio-portfolio-api on port 8081). Nothing was saved.';
      }
      if (error.status === 400) {
        return `${serverMessage || 'The stocks could not be saved.'} Nothing was saved.`;
      }
      if (error.status === 404) {
        return 'This watchlist was not found for your user. Reload the page and try again.';
      }
      return `Saving failed (HTTP ${error.status}). Nothing was saved.`;
    }
    return 'Saving failed. Nothing was saved.';
  }

  columnLabel(key: WatchlistColumnKey): string {
    return this.availableColumns.find((column) => column.key === key)?.label ?? key;
  }

  isFavoriteSymbol(item: WatchlistItem): boolean {
    return this.favoriteSymbolsByMarket[this.selectedMarket].has(item.symbol);
  }

  /** Shows the new star at once and saves it in the database; it is put back if saving fails. */
  toggleFavoriteSymbol(item: WatchlistItem): void {
    const market = this.selectedMarket;
    const { symbol } = item;
    const requestKey = `${market}:${symbol}`;
    if (this.favoriteSymbolsInFlight.has(requestKey)) {
      return;
    }
    const isFavorite = !this.favoriteSymbolsByMarket[market].has(symbol);
    this.favoriteSymbolsInFlight.add(requestKey);
    this.markFavoriteSymbol(market, symbol, isFavorite);
    this.statusMessage = `${symbol} ${isFavorite ? 'added to' : 'removed from'} favorites.`;
    this.watchlistsService.setStockFavorite(market, symbol, isFavorite, environment.currentUserId).subscribe({
      next: () => this.favoriteSymbolsInFlight.delete(requestKey),
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to save favorite ${symbol} (${market})`, error);
        this.favoriteSymbolsInFlight.delete(requestKey);
        this.markFavoriteSymbol(market, symbol, !isFavorite);
        this.statusMessage = `The favorite for ${symbol} could not be saved.`;
      },
    });
  }

  private markFavoriteSymbol(market: WatchlistMarket, symbol: string, isFavorite: boolean): void {
    const favorites = this.favoriteSymbolsByMarket[market];
    if (isFavorite) {
      favorites.add(symbol);
    } else {
      favorites.delete(symbol);
    }
    if (this.selectedMarket === market && this.isFavoritesList && favorites.size === 0) {
      this.selectedWatchlistId = this.watchlists[0]?.id ?? '';
    }
  }

  /**
   * Moves favorites that older versions kept only in this browser into the database. Stocks no longer in any
   * watchlist are dropped. The browser copy stays until every save succeeds, so a failure is retried next time.
   */
  private saveStoredFavorites(market: WatchlistMarket): void {
    const stored = readStoredFavorites(market);
    if (!stored.length) {
      return;
    }
    const listed = new Set(this.watchlists.flatMap((list) => list.items.map((item) => item.symbol)));
    const pending = stored.filter((symbol) => listed.has(symbol) && !this.favoriteSymbolsByMarket[market].has(symbol));
    pending.forEach((symbol) => this.favoriteSymbolsByMarket[market].add(symbol));
    from(pending).pipe(
      concatMap((symbol) => this.watchlistsService.setStockFavorite(market, symbol, true, environment.currentUserId)),
    ).subscribe({
      complete: () => clearStoredFavorites(market),
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to move browser favorites (${market}) to the database`, error);
        this.statusMessage = 'Some favorite stocks are not saved yet. They will be saved on a later visit.';
      },
    });
  }

  /** Delete is offered only on saved watchlists (not Favorites, which mixes lists, nor session-only lists). */
  get canDeleteStocks(): boolean {
    return !this.isFavoritesList && /^\d+$/.test(this.selectedWatchlist.id);
  }

  /** Asks for confirmation, deletes the stock from the selected watchlist in the database, then from the table. */
  removeStock(item: WatchlistItem): void {
    const watchlist = this.selectedWatchlist;
    if (!this.canDeleteStocks || this.deletingSymbols.has(item.symbol)
      || !window.confirm(`Remove ${item.symbol} from ${watchlist.name}?`)) {
      return;
    }
    this.deletingSymbols.add(item.symbol);
    const market = this.selectedMarket;
    this.watchlistsService.removeItem(market, watchlist.id, item.symbol, environment.currentUserId).subscribe({
      next: () => {
        this.deletingSymbols.delete(item.symbol);
        this.dropItemFromWatchlist(watchlist.id, item.symbol);
        this.statusMessage = `${item.symbol} removed from ${watchlist.name}.`;
      },
      error: (error: unknown) => {
        console.error(`[Watchlists] Failed to remove ${item.symbol} from ${market} watchlist ${watchlist.id}`, error);
        this.deletingSymbols.delete(item.symbol);
        if (error instanceof HttpErrorResponse && error.status === 404) {
          // Already gone on the server (e.g. deleted in another tab): match the table to the database.
          this.dropItemFromWatchlist(watchlist.id, item.symbol);
          this.statusMessage = `${item.symbol} was no longer in ${watchlist.name}; the table has been updated.`;
          return;
        }
        this.statusMessage = error instanceof HttpErrorResponse && error.status === 0
          ? `Could not reach the watchlist service (port 8081). ${item.symbol} was not removed.`
          : `Removing ${item.symbol} failed. It is still in ${watchlist.name}.`;
      },
    });
  }

  private dropItemFromWatchlist(watchlistId: string, symbol: string): void {
    this.watchlists = this.watchlists.map((list) => list.id !== watchlistId ? list : {
      ...list,
      items: list.items.filter((current) => current.symbol !== symbol),
    });
  }

  openDescriptionDialog(item: WatchlistItem): void {
    if (item.profileData?.['description']) {
      this.descriptionDialogItem = item;
    }
  }

  closeDescriptionDialog(): void {
    this.descriptionDialogItem = null;
  }

  openAiDialog(item: WatchlistItem): void {
    // Only the characters the backend accepts in a name (it rejects others), at most 150.
    const text = (value: string | number | undefined): string | null => {
      const clean = String(value ?? '').replace(/[^\p{L}\p{N} /&()+.,'%:-]/gu, ' ').replace(/\s+/g, ' ').trim();
      return clean ? clean.slice(0, 150) : null;
    };
    this.aiDialogSubject = {
      market: this.selectedMarket,
      symbol: this.selectedMarket === 'India' ? indiaApiSymbol(item.symbol) : item.symbol.trim().toUpperCase(),
      name: text(item.name),
      sector: text(item.sector),
      industry: text(item.profileData?.['industry']),
    };
  }

  closeAiDialog(): void {
    this.aiDialogSubject = null;
  }

  columnsForGroup(group: string): WatchlistColumn[] {
    return this.availableColumns.filter((column) => column.group === group);
  }

  selectProfileColumns(): void {
    const profileKeys = this.columnsForGroup('Profile').map((column) => column.key);
    this.draftColumnKeys = [
      ...this.draftColumnKeys,
      ...profileKeys.filter((key) => !this.draftColumnKeys.includes(key)),
    ];
  }

  openColumnEditor(): void {
    this.draftColumnKeys = [...this.visibleColumnKeys];
    this.columnEditorMessage = '';
    this.columnsEditorOpen = true;
  }

  isDraftColumnVisible(key: WatchlistColumnKey): boolean {
    return this.draftColumnKeys.includes(key);
  }

  toggleDraftColumn(key: WatchlistColumnKey, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }
    if (event.target.checked) {
      if (!this.draftColumnKeys.includes(key)) {
        this.draftColumnKeys = [...this.draftColumnKeys, key];
      }
      this.columnEditorMessage = '';
      return;
    }
    if (this.draftColumnKeys.length === 1) {
      event.target.checked = true;
      this.columnEditorMessage = 'Select at least one column.';
      return;
    }
    this.draftColumnKeys = this.draftColumnKeys.filter((draftKey) => draftKey !== key);
    this.columnEditorMessage = '';
  }

  /** The mouse, pen or finger drags a selected column by its handle; Escape puts it back. */
  startColumnDrag(event: PointerEvent, key: WatchlistColumnKey): void {
    if (event.button !== 0 || this.endColumnDrag) {
      return;
    }
    // Keeps the page from selecting text or scrolling under the pointer.
    event.preventDefault();
    const before = this.draftColumnKeys;
    const move = (moved: PointerEvent) => this.dragColumnTo(key, moved.clientY);
    const drop = () => this.endColumnDrag?.(true);
    const cancel = () => this.endColumnDrag?.(false);
    const escape = (pressed: KeyboardEvent) => {
      if (pressed.key === 'Escape') {
        // The dialog also closes on Escape; the first press only cancels the drag.
        pressed.stopPropagation();
        cancel();
      }
    };
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', drop);
    globalThis.addEventListener('pointercancel', cancel);
    globalThis.addEventListener('keydown', escape, true);
    this.draggingColumnKey = key;
    this.endColumnDrag = (keep) => {
      globalThis.removeEventListener('pointermove', move);
      globalThis.removeEventListener('pointerup', drop);
      globalThis.removeEventListener('pointercancel', cancel);
      globalThis.removeEventListener('keydown', escape, true);
      this.endColumnDrag = null;
      this.draggingColumnKey = null;
      if (!keep) {
        this.draftColumnKeys = before;
      }
    };
  }

  /** Arrow keys, Home and End move the focused handle's column. */
  moveColumnWithKey(event: KeyboardEvent, key: WatchlistColumnKey): void {
    const place = this.draftColumnKeys.indexOf(key);
    const last = this.draftColumnKeys.length - 1;
    const target = { ArrowUp: place - 1, ArrowDown: place + 1, Home: 0, End: last }[event.key];
    if (target === undefined || this.endColumnDrag) {
      return;
    }
    // The keys move the column instead of scrolling the list.
    event.preventDefault();
    if (target !== place && target >= 0 && target <= last) {
      this.draftColumnKeys = moveKey(this.draftColumnKeys, key, target);
      // Moving the row re-creates its button, which drops the keyboard focus.
      setTimeout(() => this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-move-key="${key}"]`)?.focus());
    }
  }

  /** Puts the dragged column before the first other row whose middle is below the pointer. */
  private dragColumnTo(key: WatchlistColumnKey, pointerY: number): void {
    const place = this.draftColumnKeys.filter((other) => {
      if (other === key) {
        return false;
      }
      const box = this.host.nativeElement.querySelector(`[data-column-key="${other}"]`)?.getBoundingClientRect();
      return box && box.top + box.height / 2 < pointerY;
    }).length;
    if (place !== this.draftColumnKeys.indexOf(key)) {
      this.draftColumnKeys = moveKey(this.draftColumnKeys, key, place);
    }
  }

  saveColumnPreferences(): void {
    if (!this.draftColumnKeys.length) {
      this.columnEditorMessage = 'Select at least one column before saving.';
      return;
    }
    const columnKeys = [...this.draftColumnKeys];
    this.isSavingColumns = true;
    this.columnEditorMessage = '';
    // Invalidate any preferences request still in flight; it would carry the old columns.
    this.columnPreferencesRequestId++;
    this.columnPreferencesService.savePreferences(environment.currentUserId, columnKeys).subscribe({
      next: () => {
        this.isSavingColumns = false;
        this.columnsEditorOpen = false;
        this.columnEditorMessage = '';
        this.statusMessage = 'Columns saved. Refreshing the watchlist columns…';
        this.refreshColumnsFromDatabase();
      },
      error: (error: unknown) => {
        this.isSavingColumns = false;
        console.error('[Watchlist columns] Failed to save column preferences', error);
        // Keep the editor open so the user can retry; the table keeps showing what is in the database.
        this.columnEditorMessage = error instanceof HttpErrorResponse && error.status !== 0
          ? `Could not save columns (HTTP ${error.status}). Please try again.`
          : 'Could not reach the preferences service. Check that the backend on port 8081 is running.';
      },
    });
  }

  /** Re-reads the saved columns from the database and redraws the table with exactly those columns. */
  private refreshColumnsFromDatabase(): void {
    const requestId = ++this.columnPreferencesRequestId;
    this.fetchColumnPreferences().subscribe((columnKeys) => {
      if (requestId !== this.columnPreferencesRequestId) {
        return;
      }
      this.visibleColumnKeys = columnKeys;
      this.statusMessage = `${columnKeys.length} columns saved and loaded from your profile.`;
    });
  }

  cancelColumnEditor(): void {
    this.endColumnDrag?.(false);
    this.columnsEditorOpen = false;
    this.columnEditorMessage = '';
  }

  getColumnValue(item: WatchlistItem, key: WatchlistColumnKey): string | number {
    switch (key) {
      case 'symbol': return item.symbol;
      case 'name': return item.name;
      case 'assetType': return item.assetType ?? '—';
      case 'price': return item.price ?? '—';
      case 'change': return item.change ?? '—';
      case 'trend': return item.trend ?? '—';
      // Sorts by where the price sits between the low and the high.
      case 'week52Range': return weekRange(item)?.percent ?? '—';
      case 'sector': return item.sector ?? '—';
      case 'score': return item.score ?? '—';
      case 'volume': return item.volume ?? '—';
      case 'changeAmount':
      case 'currency':
      case 'exchange':
      case 'exchangeShortName':
      case 'exchangeFullName':
      case 'country':
      case 'industry':
      case 'description':
      case 'updatedAt':
      case 'profileId':
      case 'cik':
      case 'isin':
      case 'cusip':
      case 'website':
      case 'lastDividend':
      case 'priceRange':
      case 'range':
      case 'image':
      case 'ceo':
      case 'fullTimeEmployees':
      case 'phone':
      case 'address':
      case 'city':
      case 'state':
      case 'zip':
      case 'ipoDate':
      case 'activelyTrading':
      case 'etf':
      case 'fund':
      case 'adr':
      case 'delisted':
      case 'open':
      case 'previousClose':
      case 'dayHigh':
      case 'dayLow':
      case 'marketCap':
      case 'averageVolume':
      case 'relativeVolume':
      case 'peRatio':
      case 'forwardPE':
      case 'eps':
      case 'pegRatio':
      case 'priceToBook':
      case 'priceToSales':
      case 'dividendYield':
      case 'roe':
      case 'roa':
      case 'grossMargin':
      case 'operatingMargin':
      case 'profitMargin':
      case 'debtToEquity':
      case 'revenueGrowth':
      case 'earningsGrowth':
      case 'freeCashFlow':
      case 'analystTarget':
      case 'week52High':
      case 'week52Low':
      case 'movingAverage50':
      case 'movingAverage200':
      case 'rsi14':
      case 'macd':
      case 'macdSignal':
      case 'beta':
      case 'shortFloat':
      case 'nextEarnings':
      case 'nseSymbol':
      case 'bseCode':
      case 'basicIndustry':
      case 'macroSector':
      case 'marketCapCategory':
      case 'fnoListed':
      case 'faceValue':
      case 'bookValue':
      case 'roce':
      case 'promoterHolding':
      case 'salesTtm':
      case 'netProfitTtm':
      case 'sharesOutstanding':
      case 'latestQuarter':
      case 'salesGrowthQoQ':
      case 'salesGrowthYoY':
      case 'profitGrowthQoQ':
      case 'profitGrowthYoY':
      case 'salesCagr3y':
      case 'salesCagr5y':
      case 'profitCagr3y':
      case 'profitCagr5y':
      case 'roe3y':
      case 'priceCagr1y':
      case 'priceCagr3y':
      case 'priceCagr5y':
      case 'analystBuyPercent':
      case 'analystRatings':
      case 'analystCount':
      case 'peerMedianPE':
      case 'priceSource':
      case 'priceAsOf':
      case 'fundamentalsAsOf':
      case 'pros':
      case 'cons':
        return item.metrics?.[key] ?? '—';
    }
  }

  /**
   * Loads market data for the selected watchlist. Runs whenever watchlists load or the selection changes. The data
   * arrives merged from folio-market-feed-svc: saved values at once, then again while it refreshes stale ones.
   */
  private loadMarketData(): void {
    this.marketSubscription?.unsubscribe();
    this.showMarketNote('');
    this.isLoadingProfiles = false;
    if (this.isLoadingWatchlists) {
      return;
    }
    if (this.selectedMarket === 'India') {
      this.loadTapetideStatus();
      this.watchMarket(indiaSymbols(this.selectedWatchlist.items),
        (symbols) => this.indiaMarketService.watchMarketData(symbols, true),
        (response) => this.applyMarketRows('India', response, indiaApiSymbol, applyIndiaMarketRow),
        indiaMarketErrorMessage);
      return;
    }
    this.watchMarket(usSymbols(this.selectedWatchlist.items),
      (symbols) => this.usMarketService.watchMarketData(symbols, true),
      (response) => this.applyMarketRows('US', response, (symbol) => symbol.trim().toUpperCase(), applyUsMarketRow),
      usMarketErrorMessage);
  }

  /** Follows one market's data for these symbols, showing how many are still being refreshed. */
  private watchMarket<Row extends { symbol: string }>(
    symbols: string[], watch: (symbols: string[]) => Observable<MarketResponse<Row>>,
    apply: (response: MarketResponse<Row>) => void, errorMessage: (error: unknown) => string,
  ): void {
    if (!symbols.length) {
      return;
    }
    const received = new Set<string>();
    this.isLoadingProfiles = true;
    this.marketSubscription = watch(symbols).subscribe({
      next: (response) => {
        this.isLoadingProfiles = false;
        response.rows.forEach((row) => received.add(row.symbol));
        apply(response);
        const refreshing = response.refreshing.length;
        this.showMarketNote(refreshing ? `Showing saved data while ${refreshing} stocks are refreshed.` : '');
      },
      error: (error: unknown) => {
        console.error(`[Market data] Unable to load ${this.selectedMarket} data`, error);
        this.isLoadingProfiles = false;
        this.statusMessage = errorMessage(error);
      },
      complete: () => {
        const missing = symbols.filter((symbol) => !received.has(symbol)).length;
        if (missing) {
          this.showMarketNote(`No market data yet for ${missing} stocks. Open the list again later.`);
        }
        if (this.selectedMarket === 'India') {
          // The refresh may have paused Tapetide.
          this.loadTapetideStatus();
        }
      },
    });
  }

  /** Fills every list of the market that holds a returned symbol. */
  private applyMarketRows<Row extends { symbol: string }>(
    market: WatchlistMarket, response: MarketResponse<Row>, key: (symbol: string) => string,
    apply: (item: WatchlistItem, row: Row) => WatchlistItem,
  ): void {
    const rows = new Map(response.rows.map((row) => [row.symbol, row]));
    this.watchlists = this.watchlists.map((list) => list.market !== market ? list : {
      ...list,
      items: list.items.map((item) => {
        const row = rows.get(key(item.symbol));
        return row ? apply(item, row) : item;
      }),
    });
  }

  /** Shows or clears a progress note, leaving any other message on screen. */
  private showMarketNote(note: string): void {
    if (!this.statusMessage || this.statusMessage === this.marketNote) {
      this.statusMessage = note;
    }
    this.marketNote = note;
  }

  formatMarketCap(value: string | number): string {
    return formatMoney(value, this.selectedWatchlist.currency);
  }

  /** The company's own website from its market data; null until one is known. */
  companyWebsite(item: WatchlistItem): string | null {
    return websiteUrl(this.getColumnValue(item, 'website'));
  }

  /** The price's place between the 52-week low and high, for the range bar. */
  weekRange(item: WatchlistItem): WeekRange | null {
    return weekRange(item);
  }

  researchSitesFor(item: WatchlistItem): readonly ResearchSite[] {
    return researchSites(this.selectedMarket, this.selectedMarket === 'India' && this.isEtf(item));
  }

  researchUrl(site: ResearchSite, item: WatchlistItem): string {
    return researchUrl(this.selectedMarket, site, item);
  }

  private sortByColumn(items: WatchlistItem[]): WatchlistItem[] {
    const key = this.sortColumnKey;
    return key ? sortRows(items, (item) => this.getColumnValue(item, key), this.sortDirection) : items;
  }

  ngOnDestroy(): void {
    this.endWatchlistDrag?.(false);
    this.watchlistOrderSubscription?.unsubscribe();
    this.endColumnDrag?.(false);
    this.marketSubscription?.unsubscribe();
    this.tapetideStatusSubscription?.unsubscribe();
    this.symbolSearchSubscription.unsubscribe();
  }

  /**
   * Closes the watchlist dropdown on any click outside it. Clicks inside the dropdown stop propagation
   * (see the .watchlist-dropdown element), so they never reach this listener.
   */
  @HostListener('document:click')
  closeWatchlistDropdownOnOutsideClick(): void {
    this.watchlistDropdownOpen = false;
  }

  @HostListener('document:keydown.escape')
  closeWatchlistDropdownOnEscape(): void {
    this.watchlistDropdownOpen = false;
  }

  /** Table text for the generic columns: money as T/B/M (rupees in Cr), percentages with 2 decimals, other decimals rounded. */
  formatCell(item: WatchlistItem, key: WatchlistColumnKey): string | number {
    const value = this.getColumnValue(item, key);
    if (typeof value !== 'number') {
      return value;
    }
    if (AMOUNT_COLUMNS.has(key)) {
      return this.formatMarketCap(value);
    }
    if (PERCENT_COLUMNS.has(key)) {
      return `${value.toFixed(2)}%`;
    }
    return Number.isInteger(value) ? value : Number(value.toFixed(2));
  }

  private loadTapetideStatus(): void {
    this.tapetideStatusSubscription?.unsubscribe();
    this.tapetideStatusSubscription = this.tapetideProfileService.getStatus().subscribe({
      next: (status) => {
        this.tapetideStatus = status;
      },
      error: (error: unknown) => console.error('[Tapetide] Failed to load status', error),
    });
  }

  /** Header note naming where the page's data comes from. */
  get marketDataNote(): string {
    if (this.selectedMarket === 'US') {
      return 'US data combined from Finnhub and FMP.';
    }
    return this.tapetideStatus?.available === false
      ? 'India data combined from Upstox and saved Tapetide profiles.'
      : 'India data combined from Tapetide and Upstox.';
  }

  /**
   * Shown on the India page while the backend has paused Tapetide. Deliberately generic: the provider's own message
   * (plan, quota, links) stays in the status response (`reason`) and is not shown to the user.
   */
  get tapetidePauseNotice(): string {
    const status = this.tapetideStatus;
    if (this.selectedMarket !== 'India' || !status || status.available) {
      return '';
    }
    const until = timestamp(status.pausedUntil);
    const refresh = until === undefined ? 'later' : `after ${formatIndiaDate(until)}`;
    return `Company details such as ratios and profiles are showing the last saved values and will refresh ${refresh}. `
      + 'Add the "Last updated" column (Edit columns) to see the date.';
  }

  /**
   * Downloads every watchlist the user has in this market from the backend, in the import format: watchlist
   * names in row 1, each list's ticker symbols in its column from row 2. Works the same from any selected list.
   */
  exportCsv(): void {
    const market = this.selectedMarket;
    this.isExporting = true;
    this.watchlistExportService.exportWatchlists(market, environment.currentUserId).subscribe({
      next: ({ blob, fileName }) => {
        this.isExporting = false;
        this.downloadFile(blob, fileName ?? `${market.toLowerCase()}-watchlists.csv`);
        const count = this.watchlists.filter((watchlist) => /^\d+$/.test(watchlist.id)).length;
        this.statusMessage = `Exported all ${count} ${market} ${count === 1 ? 'watchlist' : 'watchlists'} as CSV.`;
      },
      error: (error: unknown) => {
        console.error(`[Watchlist CSV Export] Failed for ${market} watchlists`, error);
        this.isExporting = false;
        this.statusMessage = error instanceof HttpErrorResponse && error.status === 0
          ? 'Could not reach the watchlist service (port 8081) to export the CSV.'
          : 'Exporting the CSV failed. Check the backend logs.';
      },
    });
  }

  private downloadFile(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  importCsv(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }
    const input = event.target;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
      this.statusMessage = 'CSV files must be 5 MB or smaller.';
      input.value = '';
      return;
    }
    const market: WatchlistImportMarket = this.selectedMarket === 'US' ? 'USA' : 'India';
    this.isImporting = true;
    this.statusMessage = `Uploading ${file.name} to ${market} watchlists…`;
    this.watchlistImportService.importWatchlists(file, market, environment.currentUserId).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress) {
          const percent = event.total ? Math.round((event.loaded / event.total) * 100) : undefined;
          this.statusMessage = percent === undefined
            ? `Uploading ${file.name} to ${market} watchlists…`
            : `Uploading ${file.name}: ${percent}%`;
          return;
        }
        if (event instanceof HttpResponse) {
          const response = event.body;
          if (!response) {
            this.statusMessage = 'The server returned an empty import response. Check the backend logs.';
            console.error('[Watchlist CSV Import] Server returned an empty response body', {
              status: event.status,
              url: event.url,
            });
          } else {
            const names = response.watchlistNames.length ? ` Watchlists: ${response.watchlistNames.join(', ')}.` : '';
            this.statusMessage = this.importSummaryMessage(response, market) + names;
            this.loadWatchlists(this.selectedMarket, true);
          }
          this.isImporting = false;
          input.value = '';
        }
      },
      error: (error: unknown) => {
        this.statusMessage = this.importErrorMessage(error);
        console.error('[Watchlist CSV Import] UI import failed', error);
        this.isImporting = false;
        input.value = '';
      },
      complete: () => {
        if (this.isImporting) {
          this.statusMessage = 'The upload ended without a server response. Check the browser console and backend logs.';
          console.error('[Watchlist CSV Import] Request completed without a response event');
          this.isImporting = false;
          input.value = '';
        }
      },
    });
  }

  /** For example: "Imported into USA: 1 new watchlist, 1 existing watchlist updated; 3 symbols added, 2 already present, 1 invalid." */
  private importSummaryMessage(response: WatchlistImportResponse, market: WatchlistImportMarket): string {
    const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
    const updated = response.watchlistsUpdated ?? 0;
    const skipped = response.itemsSkipped ?? 0;
    const invalid = response.itemsInvalid ?? 0;
    const watchlistParts = [`${plural(response.watchlistsCreated, 'new watchlist')}`];
    if (updated > 0) {
      watchlistParts.push(`${plural(updated, 'existing watchlist')} updated`);
    }
    const symbolParts = [`${plural(response.itemsCreated, 'symbol')} added`];
    if (skipped > 0) {
      symbolParts.push(`${skipped} already present`);
    }
    if (invalid > 0) {
      symbolParts.push(`${invalid} invalid skipped`);
    }
    return `Imported into ${market}: ${watchlistParts.join(', ')}; ${symbolParts.join(', ')}.`;
  }

  private importErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error instanceof Error && error.name === 'TimeoutError'
        ? 'The server did not respond within 120 seconds. Check that the backend is running and inspect its logs.'
        : error instanceof Error ? error.message : 'Unable to import this CSV file.';
    }
    if (error.status === 0) {
      return 'Unable to reach the watchlist service. Check that the backend is running and try again.';
    }
    if (error.status === 413) {
      return 'The CSV file is larger than the 5 MB limit.';
    }
    const payload: unknown = error.error;
    if (typeof payload === 'string' && payload.trim()) {
      return payload;
    }
    if (typeof payload === 'object' && payload !== null) {
      const errorPayload = payload as Record<string, unknown>;
      for (const key of ['message', 'error', 'detail', 'title']) {
        const message = errorPayload[key];
        if (typeof message === 'string' && message.trim()) {
          return message;
        }
      }
    }
    if (error.status === 400) {
      return 'The CSV could not be imported. Check the watchlist names, symbols, and CSV format.';
    }
    return `Unable to import this CSV file (HTTP ${error.status}).`;
  }

  /** Loads every watchlist of the market (all API pages) together with the saved table columns. */
  private loadWatchlists(market: WatchlistMarket, preserveStatusMessage = false): void {
    const requestId = ++this.watchlistRequestId;
    this.isLoadingWatchlists = true;
    this.watchlists = [];
    this.selectedWatchlistId = '';
    if (!preserveStatusMessage) {
      this.statusMessage = '';
    }

    // The table is drawn only after both arrive, so rows always appear with the saved columns and order.
    const columnsRequestId = ++this.columnPreferencesRequestId;
    forkJoin({
      watchlists: this.watchlistsService.getWatchlists(market),
      columnKeys: this.fetchColumnPreferences(),
    }).subscribe({
      next: ({ watchlists: response, columnKeys }) => {
        if (requestId !== this.watchlistRequestId) {
          return;
        }
        if (columnsRequestId === this.columnPreferencesRequestId) {
          this.visibleColumnKeys = columnKeys;
        }
        this.applyWatchlists(response, market);
      },
      error: (error: unknown) => {
        if (requestId !== this.watchlistRequestId) {
          return;
        }
        this.watchlists = [];
        this.selectedWatchlistId = '';
        this.isLoadingWatchlists = false;
        console.error('[Watchlists] Failed to load watchlists', error);
        this.statusMessage = error instanceof HttpErrorResponse && error.status === 0
          ? 'Unable to reach the watchlist service. Check that the backend is running.'
          : error instanceof HttpErrorResponse
            ? `Unable to load watchlists (HTTP ${error.status}).`
            : 'Unable to load watchlists. Please try again.';
      },
    });
  }

  private applyWatchlists(response: ApiWatchlist[], market: WatchlistMarket): void {
    const watchlists: WatchlistGroup[] = response.map((watchlist) => ({
      id: String(watchlist.id),
      name: watchlist.name,
      market: watchlist.market,
      currency: watchlist.currency,
      isFavorite: watchlist.isFavorite === true,
      items: watchlist.items.map((item) => ({
        symbol: item.symbol,
        name: item.name,
      })),
    }));
    this.favoriteSymbolsByMarket[market] = new Set(response.flatMap((watchlist) =>
      watchlist.items.filter((item) => item.isFavorite).map((item) => item.symbol)));
    // Keep the server's order (favorites first, then the rest).
    this.watchlists = watchlists;
    this.savedWatchlistOrder = watchlists.map((watchlist) => watchlist.id);
    this.saveStoredFavorites(market);
    // USA preselects the hardcoded default (TOP) wherever it sits in the list; otherwise the first watchlist.
    const defaultWatchlist = market === 'US'
      ? this.watchlists.find((watchlist) => this.isDefaultWatchlist(watchlist))
      : undefined;
    this.selectedWatchlistId = (defaultWatchlist ?? this.watchlists[0])?.id ?? '';
    this.resetSortToMarketCap();
    this.isLoadingWatchlists = false;
    this.loadMarketData();
  }

  /**
   * Fetches the user's saved columns (sorted by displayOrder). Never errors: a 404 means the user has
   * not saved any yet, and any other failure is logged; both fall back to the default columns.
   */
  private fetchColumnPreferences(): Observable<WatchlistColumnKey[]> {
    return this.columnPreferencesService.getPreferences(environment.currentUserId).pipe(
      map((response) => {
        const savedColumns = this.columnKeysFromResponse(response);
        return savedColumns.length ? savedColumns : [...DEFAULT_COLUMN_KEYS];
      }),
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse && error.status === 404)) {
          console.error('[Watchlist columns] Failed to load column preferences; showing default columns', error);
        }
        return of([...DEFAULT_COLUMN_KEYS]);
      }),
    );
  }

  /** Sorts by displayOrder and drops keys this UI no longer knows about. */
  private columnKeysFromResponse(response: WatchlistColumnPreferencesResponse | null): WatchlistColumnKey[] {
    const columns = Array.isArray(response?.columns) ? response.columns : [];
    return this.validColumnKeys([...columns]
      .sort((first, second) => first.displayOrder - second.displayOrder)
      .map((column) => column.columnKey));
  }

  private validColumnKeys(keys: string[]): WatchlistColumnKey[] {
    const validKeys = new Set<string>(this.availableColumns.map((column) => column.key));
    return [...new Set(keys)].filter((key): key is WatchlistColumnKey => validKeys.has(key));
  }
}
