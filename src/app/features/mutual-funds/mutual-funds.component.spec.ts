import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { MfFundDetail, MfFundRow, MfGroups, MfPreferences, MfSyncStatus } from '../../core/mutual-funds/mutual-fund.models';
import { MutualFundAnalysisService } from '../../core/mutual-funds/mutual-fund-analysis.service';
import { MutualFundPreferencesService } from '../../core/mutual-funds/mutual-fund-preferences.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { MutualFundsComponent } from './mutual-funds.component';

const category = (key: string, group: string, name: string, fundCount = 2) => ({
  key,
  group,
  name,
  helperText: null,
  fundCount,
  aumCrore: 1000,
});

function groups(): MfGroups {
  return {
    groups: [
      {
        name: 'Equity',
        fundCount: 4,
        categories: [category('equity-flexi-cap', 'Equity', 'Flexi Cap'), category('equity-large-cap', 'Equity', 'Large Cap')],
      },
      { name: 'Debt', fundCount: 1, categories: [category('debt-liquid', 'Debt', 'Liquid', 1)] },
    ],
    fundCount: 5,
    dataAsOf: '2026-12-11',
  };
}

const row = (schemeCode: string, name: string, categoryKey = 'equity-flexi-cap'): MfFundRow => ({
  schemeCode,
  name,
  fundName: name,
  amcCode: 'PPFAS',
  amcName: 'PPFAS Mutual Fund',
  categoryKey,
  categoryName: 'Flexi Cap',
  groupName: 'Equity',
  aumCrore: 130000,
  expenseRatio: 0.68,
  return1y: 10,
  return3y: 12.23,
  return5y: null,
  risk: 'Very High',
  riskRating: 6,
  rating: 5,
  nav: 93.1,
  navDate: '2026-12-11',
  logoUrl: null,
});

function detail(): MfFundDetail {
  return {
    schemeCode: '122639',
    slug: 'x',
    name: 'Parag Parikh Flexi Cap Fund Direct Growth',
    fundName: null,
    isin: 'INF879O01027',
    planType: 'Direct',
    schemeType: 'Growth',
    amc: {
      code: 'PPFAS',
      name: 'PPFAS Mutual Fund',
      aumCrore: 150000,
      rank: 7,
      launchDate: null,
      website: 'amc.ppfas.com',
      description: null,
      fundCount: 6,
    },
    category: {
      key: 'equity-flexi-cap',
      group: 'Equity',
      name: 'Flexi Cap',
      helperText: null,
      description: null,
      taxImpact: 'Equity taxation',
    },
    nav: 93.1,
    navDate: '2026-12-11',
    aumCrore: 130000,
    expenseRatio: 0.68,
    portfolioTurnover: 9,
    benchmark: null,
    benchmarkName: 'NIFTY 500 TRI',
    risk: 'Very High',
    riskRating: 6,
    rating: 5,
    launchDate: '2013-05-24',
    exitLoad: '2% within 365 days',
    minLumpsum: 1000,
    minSip: 1000,
    lockIn: null,
    description: null,
    availableForInvestment: true,
    closed: false,
    returns: {
      return1d: null,
      return1w: null,
      return1m: 1,
      return3m: null,
      return6m: 4,
      return1y: 10,
      return3y: 12.23,
      return5y: 20,
      return10y: null,
      sinceLaunch: 19,
      categoryReturn1y: 8,
      categoryReturn3y: 11,
      categoryReturn5y: 18,
      sharpeRatio: 0.72,
      sortinoRatio: null,
      alpha: 3,
      beta: 0.8,
      standardDeviation: 11,
      rank1y: 3,
      rank3y: 21,
      rank5y: null,
      rankCount1y: 40,
      rankCount3y: 38,
      rankCount5y: null,
    },
    managers: [{ name: 'Rajeev Thakkar', education: 'CA', experience: null, since: '2013-05-24' }],
    plans: [
      {
        planType: 'Direct',
        schemeType: 'Growth',
        schemeCode: '122639',
        nav: 93.1,
        navDate: null,
        expenseRatio: 0.68,
        return1y: 10,
        return3y: 12,
        return5y: 20,
        sinceLaunch: 19,
        availableForInvestment: true,
      },
      {
        planType: 'Regular',
        schemeType: 'Growth',
        schemeCode: '122640',
        nav: 85,
        navDate: null,
        expenseRatio: 1.29,
        return1y: 9,
        return3y: 11,
        return5y: 19,
        sinceLaunch: 18,
        availableForInvestment: false,
      },
    ],
    holdings: [
      {
        companyName: 'HDFC Bank Ltd',
        sectorName: 'Financial',
        instrumentName: 'Equity',
        assetClass: 'Equity',
        rating: null,
        weightPercent: 8.59,
        marketValueCrore: 11000,
      },
    ],
    sectorAllocation: [{ name: 'Financial', percent: 8.59 }],
    assetAllocation: [{ name: 'Equity', percent: 8.59 }],
    portfolioDate: '2026-11-30',
    detailSyncedAt: '2026-12-12T00:00:00Z',
  };
}

const idle: MfSyncStatus = {
  running: false,
  pausedUntil: null,
  message: 'Synced 5 funds.',
  fundCount: 5,
  fundsWithDetails: 5,
  lastRun: null,
};

describe('MutualFundsComponent', () => {
  const getGroups = vi.fn();
  const findFunds = vi.fn();
  const getFund = vi.fn();
  const getSyncStatus = vi.fn();
  const getPreferences = vi.fn();
  const setFundFavorite = vi.fn();
  const setCategoryFavorite = vi.fn();
  const saveCategoryOrder = vi.fn();
  const saveFundOrder = vi.fn();
  const getAnalyses = vi.fn();
  let fixture: ComponentFixture<MutualFundsComponent>;
  let page: HTMLElement;
  let preferences: MfPreferences;

  /** Of the page's address. */
  let asked: Record<string, string> = {};

  function render(): void {
    TestBed.configureTestingModule({
      imports: [MutualFundsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(asked) } } },
        {
          provide: MutualFundService,
          useValue: {
            getGroups,
            findFunds,
            getFund,
            getSyncStatus,
            getAmcs: () => of([{ code: 'PPFAS', name: 'PPFAS Mutual Fund', aumCrore: 150000, rank: 7, fundCount: 6 }]),
            getTopFunds: () => of([row('122639', 'Parag Parikh Flexi Cap Fund')]),
          },
        },
        {
          provide: MutualFundPreferencesService,
          useValue: {
            getPreferences,
            setFundFavorite,
            setCategoryFavorite,
            saveCategoryOrder,
            saveFundOrder,
          },
        },
        { provide: MutualFundAnalysisService, useValue: { getAnalyses, requestAnalysis: vi.fn(), watchPending: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(MutualFundsComponent);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
  }

  const text = () => page.textContent!.replace(/\s+/g, ' ');
  const click = (selector: string, label: string): void => {
    [...page.querySelectorAll<HTMLElement>(selector)].find((element) => element.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };
  const choose = (label: string): void => click('app-choice-toggle button', label);
  /** The menu opens on the favorites; most tests work in the list of all types. */
  const renderAll = (): void => {
    render();
    choose('All');
  };
  const categories = (group = 0) =>
    [...page.querySelectorAll('.fund-types > li')[group].querySelectorAll('.etf-group-head .sector-name')].map((node) =>
      node.textContent!.replace(/[▾▸]/, '').trim(),
    );

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    preferences = { favoriteFunds: [], favoriteCategories: ['debt-liquid'], categoryOrder: ['equity-large-cap'], fundOrders: {} };
    getGroups.mockReset().mockImplementation(() => of(groups()));
    findFunds.mockReset().mockImplementation(({ category, codes }: { category?: string; codes?: string[] }) =>
      of({
        funds: codes
          ? codes.map((code) => row(code, `Fund ${code}`))
          : category === 'equity-flexi-cap'
            ? [row('122639', 'Parag Parikh Flexi Cap Fund'), row('118955', 'HDFC Flexi Cap Fund')]
            : [],
        page: 0,
        size: 25,
        total: 2,
      }),
    );
    getFund.mockReset().mockReturnValue(of(detail()));
    getSyncStatus.mockReset().mockReturnValue(of(idle));
    getPreferences.mockReset().mockImplementation(() => of(preferences));
    setFundFavorite.mockReset().mockReturnValue(of(undefined));
    setCategoryFavorite.mockReset().mockReturnValue(of(undefined));
    saveCategoryOrder.mockReset().mockReturnValue(of(undefined));
    saveFundOrder.mockReset().mockReturnValue(of(undefined));
    getAnalyses
      .mockReset()
      .mockReturnValue(of({ kind: 'FUND', key: 'x', name: 'x', analyses: [], pending: [], failures: [], providers: [] }));
  });

  afterEach(() => vi.useRealTimers());

  it('opens the fund that a link from another page names', () => {
    asked = { fund: '122639' };
    render();
    asked = {};
    expect(getFund).toHaveBeenCalledWith('122639');
    expect(text()).toContain('Parag Parikh Flexi Cap Fund Direct Growth');
  });

  it('opens on the favorites, lists the fund types with categories in the saved order under All, and the landing view', () => {
    render();

    expect(text()).toContain('▾ Favorite categories (1)');
    choose('All');
    expect(text()).toContain('▾ Fund types (2)');
    expect(categories()).toEqual(['Large Cap', 'Flexi Cap']);
    expect(text()).toContain('Data as of 11 Dec 2026');
    expect(text()).toContain('Top funds by size');
    expect(text()).toContain('Top fund houses');
    expect(text()).toContain('Mutual fund investments are subject to market risks');
  });

  it('finds funds by name or fund house in the find box and keeps their types and categories in the list', async () => {
    findFunds.mockImplementation(({ q }: { q?: string }) =>
      of({ funds: q ? [row('118955', 'Axis ELSS Tax Saver Fund', 'equity-large-cap')] : [], page: 0, size: 50, total: q ? 1 : 0 }),
    );
    render();
    const box = page.querySelector<HTMLInputElement>('input[type="search"]')!;

    box.value = 'axis elss';
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).toContain('Searching funds…');
    await vi.advanceTimersByTimeAsync(350);
    fixture.detectChanges();

    expect(findFunds).toHaveBeenCalledWith({ q: 'axis elss', sort: 'AUM', size: 50 });
    expect(text()).toContain('Funds matching “axis elss”');
    expect(text()).toContain('Axis ELSS Tax Saver Fund');
    const found = page.querySelector<HTMLElement>('.fund-pick')!;
    expect(found.title).toBe('Axis ELSS Tax Saver Fund');
    expect(found.textContent!.trim()).toBe('Axis ELSS Tax Saver Fund'); // the name only, on one line
    expect(categories()).toEqual(['Large Cap']); // only the found fund's category stays in the type list

    click('.sector-pick', 'Axis ELSS Tax Saver Fund');
    expect(getFund).toHaveBeenCalledWith('118955');

    box.value = '';
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text()).not.toContain('Funds matching');
    choose('All');
    expect(categories()).toEqual(['Large Cap', 'Flexi Cap']);
  });

  it('keeps one type and one category open, and shows ten funds until Show all', () => {
    findFunds.mockImplementation(({ category }: { category?: string }) =>
      of({ funds: Array.from({ length: 12 }, (_, index) => row(`${category}-${index}`, `Fund ${index}`)), page: 0, size: 500, total: 12 }),
    );
    renderAll();
    const shown = () => [...page.querySelectorAll('[data-fund-row]')].map((fund) => fund.getAttribute('data-fund-row')!);
    click('.type-pick', 'Flexi Cap');
    expect(shown().length).toBe(10);
    click('nav button', 'Show all 12');
    expect(shown().length).toBe(12);

    click('.type-pick', 'Large Cap');
    expect(shown().length).toBe(10);
    expect(shown()[0]).toBe('equity-large-cap-0');

    click('.type-pick', 'Debt');
    expect(shown()).toEqual([]);
    expect(categories(0)).toEqual([]);
    expect(categories(1)).toEqual(['Liquid']);
  });

  it('opens a favorite category to show its funds and its table', () => {
    preferences.favoriteCategories = ['equity-flexi-cap'];
    render();
    click('.favorite-categories .type-pick', 'Flexi Cap');

    expect([...page.querySelectorAll('.favorite-categories .fund-pick')].map((fund) => fund.textContent!.trim())).toEqual([
      'Parag Parikh Flexi Cap Fund',
      'HDFC Flexi Cap Fund',
    ]);
    expect(page.querySelector('app-mf-fund-table')).not.toBeNull();
  });

  it('says when no fund matches and when the search fails', async () => {
    findFunds.mockImplementation(({ q }: { q?: string }) =>
      q === 'zzz' ? of({ funds: [], page: 0, size: 50, total: 0 }) : throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    render();
    const box = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    box.value = 'zzz';
    box.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(350);
    fixture.detectChanges();
    expect(text()).toContain('No fund or fund house matches.');

    box.value = 'boom';
    box.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(350);
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('could not be searched');
  });

  it('opens a category: its funds in the side list and the table, and its AI analysis', async () => {
    renderAll();
    click('.type-pick', 'Flexi Cap');
    await vi.advanceTimersByTimeAsync(300);
    fixture.detectChanges();

    expect(text()).toContain('Flexi Cap funds');
    expect(page.querySelectorAll('[data-fund-row]').length).toBe(2);
    // A fund in the side list is its name alone, with the full name as the tooltip; no amount or category line.
    const picks = [...page.querySelectorAll<HTMLElement>('[data-fund-row] .fund-pick')];
    expect(picks.map((pick) => pick.title)).toEqual(['Parag Parikh Flexi Cap Fund', 'HDFC Flexi Cap Fund']);
    expect(picks.every((pick) => pick.querySelectorAll('span').length === 1 && !pick.textContent!.includes('₹'))).toBe(true);
    expect(page.querySelectorAll('app-mf-fund-table tbody tr').length).toBe(2);
    expect(getAnalyses).toHaveBeenCalledWith('CATEGORY', 'equity-flexi-cap');
  });

  it('opens a fund with its details, plans, holdings and analysis, and Back returns', async () => {
    renderAll();
    click('.type-pick', 'Flexi Cap');
    click('[data-fund-row] .sector-pick', 'Parag Parikh');

    expect(text()).toContain('Parag Parikh Flexi Cap Fund Direct Growth');
    expect(text()).toContain('2% within 365 days');
    expect(text()).toContain('Rajeev Thakkar');
    expect(text()).toContain('Regular Growth');
    expect(text()).toContain('HDFC Bank Ltd');
    expect(text()).toContain('21 of 38');
    expect(getAnalyses).toHaveBeenCalledWith('FUND', '122639');

    click('.mf-back', 'Back');
    expect(text()).toContain('Flexi Cap funds');
  });

  it('stars a fund at once, saves it and lists it under favorite funds', () => {
    renderAll();
    click('.type-pick', 'Flexi Cap');
    (page.querySelector('[data-fund-row="122639"] .favorite-star') as HTMLElement).click();
    fixture.detectChanges();

    expect(setFundFavorite).toHaveBeenCalledWith('122639', true);
    choose('Favorites');
    expect(text()).toContain('▾ Favorite funds (1)');
    expect(findFunds).toHaveBeenCalledWith(expect.objectContaining({ codes: ['122639'] }));
    // Favorite funds are one line each: the name, with the full name as the tooltip, and no category line.
    const favoritePicks = [...page.querySelectorAll<HTMLElement>('.favorite-funds .fund-pick')].filter(
      (pick) => pick.title === 'Fund 122639',
    );
    expect(favoritePicks.length).toBeGreaterThan(0);
    expect(favoritePicks[0].textContent!.trim()).toBe('Fund 122639');
  });

  it('puts a star back with the reason when saving fails', () => {
    setCategoryFavorite.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    renderAll();
    click('.etf-group-head .favorite-star', '☆');

    expect(text()).toContain('could not be saved');
    expect(page.querySelectorAll('.etf-group-head .favorite-star[aria-pressed="true"]').length).toBe(0);
  });

  it('moves a category with the keyboard within its type and saves the whole order', () => {
    renderAll();
    expect(page.querySelector('.drag-handle')).toBeNull();
    click('nav button', 'Arrange');
    const handle = page.querySelector('[data-category-row="equity-flexi-cap"] .drag-handle') as HTMLElement;
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    fixture.detectChanges();

    expect(categories()).toEqual(['Flexi Cap', 'Large Cap']);
    expect(saveCategoryOrder).toHaveBeenCalledWith(['equity-flexi-cap', 'equity-large-cap', 'debt-liquid']);
  });

  it('says when Groww limited the sync and until when, so no one starts another', () => {
    getSyncStatus.mockReturnValue(
      of({
        ...idle,
        pausedUntil: '2026-12-13T07:00:00Z',
        message: 'Groww answered 429 Too Many Requests, so mutual fund syncs are paused until 13 Dec 12:30 IST.',
      }),
    );
    render();

    expect(text()).toContain('Groww limit reached.');
    expect(text()).toContain('Do not start another sync before');
  });

  it('explains an empty catalog and shows why the categories failed to load', () => {
    getSyncStatus.mockReturnValue(of({ ...idle, fundCount: 0, message: 'The catalog has not been synced yet.' }));
    getGroups.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    render();

    expect(text()).toContain('No mutual funds are saved yet.');
    expect(text()).toContain('The market data service (port 8082) is not reachable.');
  });

  it('keeps showing the page while the fund is loading', () => {
    getFund.mockReturnValue(NEVER);
    render();
    click('.link-button', 'Parag Parikh');

    expect(text()).toContain('Loading the fund…');
  });
});
