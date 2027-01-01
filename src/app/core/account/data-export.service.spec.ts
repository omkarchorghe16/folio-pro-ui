import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ProfileService } from '../auth/profile.service';
import { CryptoCatalogService } from '../crypto/crypto-catalog.service';
import { MutualFundPurchasesService } from '../mutual-funds/mutual-fund-purchases.service';
import { MutualFundSalesService } from '../mutual-funds/mutual-fund-sales.service';
import { GoalsService } from '../portfolio/goals.service';
import { PortfolioEntriesService } from '../portfolio/portfolio-entries.service';
import { StockHoldingsService } from '../portfolio/stock-holdings.service';
import { StockSalesService } from '../portfolio/stock-sales.service';
import { PreferencesService } from '../preferences/preferences.service';
import { WatchlistsService } from '../watchlists/watchlists.service';
import { DataExportService } from './data-export.service';

describe('DataExportService', () => {
  function setUp(crypto: unknown) {
    TestBed.configureTestingModule({
      providers: [
        { provide: ProfileService, useValue: { getProfile: () => of({ id: 7 }) } },
        { provide: PreferencesService, useValue: { load: () => of({ dateFormat: 'ISO' }) } },
        { provide: PortfolioEntriesService, useValue: { getSummary: (_: number, market: string) => of({ market }) } },
        {
          provide: StockHoldingsService,
          useValue: {
            listHoldings: (_: number, market: string) => (market === 'India' ? throwError(() => new Error('x')) : of([{ symbol: 'AAPL' }])),
          },
        },
        { provide: StockSalesService, useValue: { listSales: (market: string) => of([{ symbol: `SOLD-${market}` }]) } },
        { provide: GoalsService, useValue: { listGoals: () => of([{ name: 'House' }]) } },
        { provide: MutualFundPurchasesService, useValue: { listPurchases: () => of([{ schemeCode: '100001' }]) } },
        { provide: MutualFundSalesService, useValue: { listSales: () => of([{ schemeCode: '100002' }]) } },
        { provide: WatchlistsService, useValue: { getWatchlists: () => of([]) } },
        { provide: CryptoCatalogService, useValue: { getCatalog: () => crypto } },
      ],
    });
    return TestBed.inject(DataExportService);
  }

  it('gathers every part by market and names the parts that could not be read', () => {
    let result: unknown;
    setUp(of({ categories: [], coins: [] }))
      .collect()
      .subscribe((data) => (result = data));
    expect(result).toMatchObject({
      unavailable: ['stock holdings (India)'],
      profile: { id: 7 },
      settings: { dateFormat: 'ISO' },
      portfolioEntries: { US: { market: 'US' }, India: { market: 'India' } },
      stockHoldings: { US: [{ symbol: 'AAPL' }], India: null },
      stockSales: { US: [{ symbol: 'SOLD-US' }], India: [{ symbol: 'SOLD-India' }] },
      goals: [{ name: 'House' }],
      mutualFundPurchases: [{ schemeCode: '100001' }],
      mutualFundSales: [{ schemeCode: '100002' }],
      watchlists: { US: [], India: [] },
      crypto: { categories: [], coins: [] },
    });
  });

  it('still writes the file when the crypto part fails', () => {
    let result: { unavailable: string[]; crypto: unknown } | undefined;
    setUp(throwError(() => new Error('down')))
      .collect()
      .subscribe((data) => (result = data as typeof result));
    expect(result?.unavailable).toContain('crypto');
    expect(result?.crypto).toBeNull();
  });
});
