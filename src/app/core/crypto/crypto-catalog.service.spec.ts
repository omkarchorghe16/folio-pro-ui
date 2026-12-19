import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CryptoCatalogService } from './crypto-catalog.service';
import { currentUserId } from '../auth/current-user';

describe('CryptoCatalogService', () => {
  const base = `${environment.apiBaseUrl}/api/v1/crypto-catalog`;
  const userId = String(currentUserId());
  let service: CryptoCatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CryptoCatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the catalog of the user', () => {
    service.getCatalog().subscribe();

    const request = http.expectOne((candidate) => candidate.url === base);
    expect(request.request.params.get('userId')).toBe(userId);
    request.flush({ categories: [], coins: [] });
  });

  it('adds a group and a coin for the user', () => {
    service.addGroup({ name: 'DeFi', description: null }).subscribe();
    const group = http.expectOne((candidate) => candidate.url === `${base}/categories`);
    expect(group.request.method).toBe('POST');
    expect(group.request.body).toEqual({ name: 'DeFi', description: null });
    expect(group.request.params.get('userId')).toBe(userId);
    group.flush({});

    service.addCoin({ symbol: 'UNI', name: null, notes: null, categoryIds: [3] }).subscribe();
    const coin = http.expectOne((candidate) => candidate.url === `${base}/coins`);
    expect(coin.request.body.categoryIds).toEqual([3]);
    coin.flush({});
  });

  it('saves the order of the groups and of the coins in a group', () => {
    service.saveGroupOrder([2, 1]).subscribe();
    const groups = http.expectOne((candidate) => candidate.url === `${base}/category-order`);
    expect(groups.request.method).toBe('PUT');
    expect(groups.request.body).toEqual({ categoryIds: [2, 1] });
    groups.flush(null);

    service.saveCoinOrder(5, [9, 8]).subscribe();
    const coins = http.expectOne((candidate) => candidate.url === `${base}/categories/5/coin-order`);
    expect(coins.request.body).toEqual({ coinIds: [9, 8] });
    expect(coins.request.params.get('userId')).toBe(userId);
    coins.flush(null);
  });

  it('saves favorite coins and groups for the user', () => {
    service.setCoinFavorite(7, true).subscribe();
    const coin = http.expectOne((candidate) => candidate.url === `${base}/coin-favorites/7`);
    expect(coin.request.body).toEqual({ isFavorite: true });
    expect(coin.request.params.get('userId')).toBe(userId);
    coin.flush(null);

    service.setGroupFavorite(4, false).subscribe();
    const group = http.expectOne((candidate) => candidate.url === `${base}/category-favorites/4`);
    expect(group.request.body).toEqual({ isFavorite: false });
    group.flush(null);
  });
});
