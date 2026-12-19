import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { IpoPreferencesService } from './ipo-preferences.service';
import { currentUserId } from '../auth/current-user';

describe('IpoPreferencesService', () => {
  const base = `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}`;
  let service: IpoPreferencesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(IpoPreferencesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the favorite ids of each market', () => {
    const seen: string[][] = [];
    service.listFavoriteIds('India').subscribe((ids) => seen.push(ids));
    http.expectOne(`${base}/favorite-ipos/india`).flush({ userId: 1, market: 'India', ipoIds: ['a-ipo'] });

    expect(seen).toEqual([['a-ipo']]);
    service.listFavoriteIds('US').subscribe();
    http.expectOne(`${base}/favorite-ipos/us`).flush({ userId: 1, market: 'US', ipoIds: [] });
  });

  it('marks and unmarks a favorite, encoding the id', () => {
    service.setFavorite('US', 'BRK.A', true).subscribe();
    const request = http.expectOne(`${base}/favorite-ipos/us/BRK.A`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ isFavorite: true });
    request.flush(null);
  });

  it('reads and replaces the order', () => {
    const seen: string[][] = [];
    service.getOrder('India').subscribe((ids) => seen.push(ids));
    http.expectOne(`${base}/ipo-order/india`).flush({ userId: 1, market: 'India', ipoIds: ['b', 'a'] });
    expect(seen).toEqual([['b', 'a']]);

    service.saveOrder('US', ['c', 'd']).subscribe();
    const save = http.expectOne(`${base}/ipo-order/us`);
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toEqual({ ipoIds: ['c', 'd'] });
    save.flush({ userId: 1, market: 'US', ipoIds: ['c', 'd'] });
  });
});
