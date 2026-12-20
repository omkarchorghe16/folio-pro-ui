import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { MfFundTableComponent } from './mf-fund-table.component';

describe('MfFundTableComponent', () => {
  const findFunds = vi.fn();
  let fixture: ComponentFixture<MfFundTableComponent>;
  let table: HTMLElement;

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(300);
    fixture.detectChanges();
  };
  const lastQuery = () => findFunds.mock.calls.at(-1)![0];

  beforeEach(async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    findFunds.mockReset().mockReturnValue(of({ funds: [], page: 0, size: 25, total: 60 }));
    TestBed.configureTestingModule({
      imports: [MfFundTableComponent],
      providers: [{ provide: MutualFundService, useValue: { findFunds } }],
    });
    fixture = TestBed.createComponent(MfFundTableComponent);
    fixture.componentRef.setInput('categoryKey', 'equity-flexi-cap');
    fixture.componentRef.setInput('amcs', [{ code: 'PPFAS', name: 'PPFAS Mutual Fund', aumCrore: 1, rank: 1, fundCount: 1 }]);
    fixture.detectChanges();
    table = fixture.nativeElement as HTMLElement;
    await settle();
  });

  afterEach(() => vi.useRealTimers());

  it('loads the largest funds of the category first, in pages of 25', () => {
    expect(lastQuery()).toEqual(
      expect.objectContaining({
        category: 'equity-flexi-cap',
        sort: 'AUM',
        ascending: false,
        page: 0,
        size: 25,
      }),
    );
    expect(table.textContent).toContain('Page 1 of 3');
  });

  it('sorts expense ratios from the lowest, filters by fund house and pages', async () => {
    const [amc, sort] = [...table.querySelectorAll('select')];
    sort.value = 'EXPENSE_RATIO';
    sort.dispatchEvent(new Event('change'));
    amc.value = 'PPFAS';
    amc.dispatchEvent(new Event('change'));
    await settle();
    expect(lastQuery()).toEqual(expect.objectContaining({ sort: 'EXPENSE_RATIO', ascending: true, amc: 'PPFAS', page: 0 }));

    [...table.querySelectorAll<HTMLButtonElement>('.mf-pager button')].find((button) => button.textContent!.includes('Next'))!.click();
    await settle();
    expect(lastQuery().page).toBe(1);
  });

  it('searches after typing stops and starts again from the first page', async () => {
    const search = table.querySelector('input') as HTMLInputElement;
    search.value = 'parag';
    search.dispatchEvent(new Event('input'));
    await settle();

    expect(lastQuery()).toEqual(expect.objectContaining({ q: 'parag', page: 0 }));
  });
});
