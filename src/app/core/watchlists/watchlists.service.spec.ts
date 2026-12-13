import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { WatchlistsService } from './watchlists.service';

describe('WatchlistsService', () => {
  const base = `${environment.apiBaseUrl}/api/v1/watchlists`;
  let service: WatchlistsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(WatchlistsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('saves a favorite stock for its market and user', () => {
    service.setStockFavorite('India', 'M&M', true, 1).subscribe();

    const request = http.expectOne(`${base}/india/favorite-symbols/M%26M?userId=1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ isFavorite: true });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });
});
