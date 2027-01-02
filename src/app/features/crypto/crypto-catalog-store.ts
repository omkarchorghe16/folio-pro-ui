import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CryptoCatalog, CryptoCoin, CryptoGroup } from '../../core/crypto/crypto.models';
import { CryptoCatalogService } from '../../core/crypto/crypto-catalog.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { QueuedSave, createSaveQueue } from '../../shared/state/save-queue';
import { moveKey } from '../../shared/utils/list-order';

interface CryptoSave extends QueuedSave {
  /** Undoes the change shown; without it the saved catalog is loaded again. */
  undo?: () => void;
}

/**
 * The Crypto page's groups and coins, with its favorites and order as the user changes them. Changes show at once
 * and are saved one at a time. One instance per page.
 */
@Injectable()
export class CryptoCatalogStore {
  readonly catalog = signal<CryptoCatalog | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');
  /** Read out after a move. */
  readonly announcement = signal('');

  readonly allGroups = computed(() => this.catalog()?.categories ?? []);
  readonly allCoins = computed(() => this.catalog()?.coins ?? []);
  readonly coinById = computed(() => new Map(this.allCoins().map((coin) => [coin.id, coin])));

  private readonly catalogService = inject(CryptoCatalogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queueSave = createSaveQueue<CryptoSave>((save, failure) => this.settle(save, failure));

  load(): void {
    this.loadError.set('');
    this.catalogService
      .getCatalog()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (catalog) => {
          this.isLoading.set(false);
          this.catalog.set(catalog);
        },
        error: (error: unknown) => {
          this.isLoading.set(false);
          this.loadError.set(apiErrorMessage(error, 'The coins could not be loaded.'));
        },
      });
  }

  label(coin: CryptoCoin): string {
    return coin.name ? `${coin.symbol} ${coin.name}` : coin.symbol;
  }

  groupNow(groupId: number): CryptoGroup | undefined {
    return this.allGroups().find((group) => group.id === groupId);
  }

  // ---- favorites -----------------------------------------------------------------------------------------

  /** Changes the star at once and puts it back, with the reason, if saving fails. */
  toggleFavorite(coin: CryptoCoin): void {
    const isFavorite = !coin.favorite;
    this.saveError.set('');
    this.markFavorite(coin.id, isFavorite);
    this.queueSave({
      request: this.catalogService.setCoinFavorite(coin.id, isFavorite),
      failure: `The favorite ${this.label(coin)} could not be saved.`,
      undo: () => this.markFavorite(coin.id, !isFavorite),
    });
  }

  toggleGroupFavorite(group: CryptoGroup): void {
    const isFavorite = !group.favorite;
    this.saveError.set('');
    this.markGroupFavorite(group.id, isFavorite);
    this.queueSave({
      request: this.catalogService.setGroupFavorite(group.id, isFavorite),
      failure: `The favorite group ${group.name} could not be saved.`,
      undo: () => this.markGroupFavorite(group.id, !isFavorite),
    });
  }

  // ---- order ---------------------------------------------------------------------------------------------

  moveGroup(group: CryptoGroup, place: number): void {
    this.catalog.update((catalog) => {
      if (!catalog) {
        return catalog;
      }
      const byId = new Map(catalog.categories.map((other) => [other.id, other]));
      const reordered = moveKey(
        catalog.categories.map((other) => other.id),
        group.id,
        place,
      ).map((id, index) => ({ ...byId.get(id)!, sortOrder: index + 1 }));
      return { ...catalog, categories: reordered };
    });
  }

  moveCoin(group: CryptoGroup, coin: CryptoCoin, place: number): void {
    this.catalog.update(
      (catalog) =>
        catalog && {
          ...catalog,
          categories: catalog.categories.map((other) =>
            other.id === group.id ? { ...other, coinIds: moveKey(other.coinIds, coin.id, place) } : other,
          ),
        },
    );
  }

  saveGroupOrder(group: CryptoGroup): void {
    const ids = this.allGroups().map((other) => other.id);
    this.announcement.set(`${group.name} moved to position ${ids.indexOf(group.id) + 1} of ${ids.length}.`);
    this.saveError.set('');
    this.queueSave({
      request: this.catalogService.saveGroupOrder(ids),
      failure: 'The order of the groups could not be saved.',
    });
  }

  saveCoinOrder(group: CryptoGroup, coin: CryptoCoin): void {
    const ids = this.groupNow(group.id)?.coinIds ?? [];
    this.announcement.set(`${coin.symbol} moved to position ${ids.indexOf(coin.id) + 1} of ${ids.length}.`);
    this.saveError.set('');
    this.queueSave({
      request: this.catalogService.saveCoinOrder(group.id, ids),
      failure: `The order of the coins in ${group.name} could not be saved.`,
    });
  }

  private settle(save: CryptoSave, failure: string): void {
    if (!failure) {
      return;
    }
    this.saveError.set(failure);
    if (save.undo) {
      save.undo();
    } else {
      this.load();
    }
  }

  private markGroupFavorite(groupId: number, favorite: boolean): void {
    this.catalog.update(
      (catalog) =>
        catalog && {
          ...catalog,
          categories: catalog.categories.map((group) => (group.id === groupId ? { ...group, favorite } : group)),
        },
    );
  }

  private markFavorite(coinId: number, favorite: boolean): void {
    this.catalog.update(
      (catalog) =>
        catalog && {
          ...catalog,
          coins: catalog.coins.map((coin) => (coin.id === coinId ? { ...coin, favorite } : coin)),
        },
    );
  }
}
