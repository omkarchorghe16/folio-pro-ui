import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { EtfCatalogService } from './etf-catalog.service';
import { currentUserId } from '../auth/current-user';

describe('EtfCatalogService', () => {
  const base = `${environment.apiBaseUrl}/api/v1/etf-catalog`;
  let service: EtfCatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EtfCatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the catalog of each market for the user', () => {
    service.getCatalog('India').subscribe();
    const request = http.expectOne((candidate) => candidate.url === `${base}/india`);
    expect(request.request.params.get('userId')).toBe(String(currentUserId()));
    request.flush({ market: 'India', categories: [], etfs: [] });

    service.getCatalog('US').subscribe();
    http.expectOne((candidate) => candidate.url === `${base}/us`).flush({ market: 'US', categories: [], etfs: [] });
  });

  it('saves a favorite type for the current user', () => {
    service.setGroupFavorite('India', 4, true).subscribe();

    const request = http.expectOne((candidate) => candidate.url === `${base}/india/category-favorites/4`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ isFavorite: true });
    expect(request.request.params.get('userId')).toBe(String(currentUserId()));
    request.flush(null);
  });

  it('adds a group and an ETF', () => {
    service.addGroup('US', { kind: 'TYPE', name: 'Large cap', description: null }).subscribe();
    const group = http.expectOne(`${base}/us/categories`);
    expect(group.request.method).toBe('POST');
    expect(group.request.body).toEqual({ kind: 'TYPE', name: 'Large cap', description: null });
    group.flush({});

    service.addEtf('India', { symbol: 'NIFTYBEES', name: null, notes: null, categoryIds: [3] }).subscribe();
    const etf = http.expectOne((candidate) => candidate.url === `${base}/india/etfs`);
    expect(etf.request.body.categoryIds).toEqual([3]);
    etf.flush({});
  });

  it('saves the order of groups and of the ETFs in a group', () => {
    service.saveGroupOrder('India', 'SECTOR', [2, 1]).subscribe();
    const groups = http.expectOne(`${base}/india/category-order`);
    expect(groups.request.method).toBe('PUT');
    expect(groups.request.body).toEqual({ kind: 'SECTOR', categoryIds: [2, 1] });
    groups.flush(null);

    service.saveEtfOrder('US', 5, [9, 8]).subscribe();
    const etfs = http.expectOne(`${base}/us/categories/5/etf-order`);
    expect(etfs.request.body).toEqual({ etfIds: [9, 8] });
    etfs.flush(null);
  });

  it('marks a favorite for the user', () => {
    service.setFavorite('US', 4, true).subscribe();
    const request = http.expectOne((candidate) => candidate.url === `${base}/us/favorites/4`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ isFavorite: true });
    expect(request.request.params.get('userId')).toBe(String(currentUserId()));
    request.flush(null);
  });

  it('exports a CSV blob and uploads a file for import', () => {
    service.exportCsv('India').subscribe();
    const download = http.expectOne(`${base}/india/export`);
    expect(download.request.responseType).toBe('blob');
    download.flush(new Blob(['kind,group']));
    expect(service.exportFileName('India')).toBe('india-etfs.csv');
    expect(service.exportFileName('US')).toBe('us-etfs.csv');

    const file = new File(['kind,group,symbol'], 'etfs.csv', { type: 'text/csv' });
    service.importCsv('US', file).subscribe();
    const upload = http.expectOne(`${base}/us/import`);
    expect(upload.request.method).toBe('POST');
    expect((upload.request.body as FormData).get('file')).toBeInstanceOf(File);
    upload.flush({ market: 'US', categoriesAdded: 1, etfsAdded: 1, membershipsAdded: 1, rowsSkipped: 0 });
  });
});
