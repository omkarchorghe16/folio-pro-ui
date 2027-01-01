import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EtfSplitService } from './etf-split.service';

describe('EtfSplitService', () => {
  let service: EtfSplitService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EtfSplitService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reads the saved splits, and asks nothing without ETFs', () => {
    let rows: unknown;
    service.getSaved('India', ['ONE', 'TWO']).subscribe((found) => (rows = found));
    http.expectOne('/api/etfs/india/splits?symbols=ONE,TWO').flush({ rows: [] });
    expect(rows).toEqual([]);
    service.getSaved('US', []).subscribe();
  });

  it('sends names the service accepts', () => {
    service.estimate('US', [{ symbol: 'ONE', name: 'One™ ETF' }]).subscribe();
    const { request } = http.expectOne('/api/etfs/us/splits/analysis');
    expect(request.body).toEqual({ etfs: [{ symbol: 'ONE', name: 'One  ETF' }] });
  });
});
