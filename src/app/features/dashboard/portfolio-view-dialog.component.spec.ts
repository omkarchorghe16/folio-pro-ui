import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PortfolioEntriesSummary } from '../../core/portfolio/portfolio-entries.models';
import { PortfolioEntriesService } from '../../core/portfolio/portfolio-entries.service';
import { PortfolioViewDialogComponent } from './portfolio-view-dialog.component';

function summary(extra: Partial<PortfolioEntriesSummary> = {}): PortfolioEntriesSummary {
  return {
    userId: 1,
    country: 'US',
    currency: 'USD',
    history: [],
    totals: { investedAmount: 1000, currentValue: 1250, profit: 250 } as PortfolioEntriesSummary['totals'],
    assets: [
      { assetType: 'STOCKS', name: 'Stocks', subAssets: [], investedAmount: 700, currentValue: 900, profit: 200 },
      {
        assetType: 'BONDS',
        name: 'Bonds',
        subAssets: [{ subAssetType: 'SUB_A', name: 'Treasury', investedAmount: 300, currentValue: 350, profit: 50 }],
        investedAmount: 300,
        currentValue: 350,
        profit: 50,
      },
    ],
    ...extra,
  };
}

describe('PortfolioViewDialogComponent', () => {
  const deleteType = vi.fn();
  let fixture: ComponentFixture<PortfolioViewDialogComponent>;
  let component: PortfolioViewDialogComponent;
  let page: HTMLElement;

  function render(value = summary()): void {
    HTMLDialogElement.prototype.showModal = vi.fn();
    TestBed.configureTestingModule({
      imports: [PortfolioViewDialogComponent],
      providers: [{ provide: PortfolioEntriesService, useValue: { deleteType } }],
    });
    fixture = TestBed.createComponent(PortfolioViewDialogComponent);
    fixture.componentRef.setInput('summary', value);
    component = fixture.componentInstance;
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const popup = () => page.querySelector('app-confirm dialog');
  const answer = (label: string): void => {
    [...popup()!.querySelectorAll('button')].find((button) => button.textContent!.trim() === label)!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    deleteType.mockReset();
    sessionStorage.setItem('folio-session', JSON.stringify({ accountId: 7 }));
  });
  afterEach(() => {
    sessionStorage.removeItem('folio-session');
    vi.restoreAllMocks();
  });

  it('opens as a modal with the country heading and the totals', () => {
    render();
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(page.querySelector('h2')?.textContent).toBe('US portfolio breakdown');
    expect(page.querySelector('.dialog-totals')?.textContent).toContain('$1,250');
    expect(page.querySelector('.dialog-totals')?.textContent).toContain('+$250');
  });

  it('says so when there are no entries', () => {
    render(summary({ assets: [], totals: null }));
    expect(page.textContent).toContain('No entries yet.');
    expect(page.querySelector('.dialog-totals')).toBeNull();
  });

  it('does nothing when the person declines the confirmation', () => {
    render();
    component.remove({ code: 'STOCKS', name: 'Stocks', subCount: 0 });
    fixture.detectChanges();
    answer('Cancel');
    expect(popup()).toBeNull();
    expect(deleteType).not.toHaveBeenCalled();
  });

  it('deletes the type for the signed-in person, says so and asks for a reload of the summary', () => {
    render();
    deleteType.mockReturnValue(of({}));
    let changed = 0;
    component.changed.subscribe(() => changed++);
    component.remove({ code: 'BONDS', name: 'Bonds', subCount: 1 });
    fixture.detectChanges();
    expect(popup()!.textContent).toContain('and its 1 sub asset type');
    answer('Delete');
    expect(deleteType).toHaveBeenCalledWith(7, 'US', expect.stringMatching(/^\d{4}-\d{2}$/), 'BONDS');
    expect(page.querySelector('[role="status"]')?.textContent).toBe('Deleted Bonds.');
    expect(changed).toBe(1);
    expect(component.deleting()).toBe(false);
  });

  it('warns that the last entry falls back to earlier amounts', () => {
    render(summary({ assets: [summary().assets[0]] }));
    component.remove({ code: 'STOCKS', name: 'Stocks', subCount: 0 });
    fixture.detectChanges();
    expect(popup()!.textContent).toContain('last entry');
  });

  it('shows why a delete failed and stays open', () => {
    render();
    deleteType.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    let changed = 0;
    component.changed.subscribe(() => changed++);
    component.remove({ code: 'STOCKS', name: 'Stocks', subCount: 0 });
    fixture.detectChanges();
    answer('Delete');
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Stocks');
    expect(changed).toBe(0);
    expect(component.deleting()).toBe(false);
  });

  it('emits closed when the dialog asks to close', () => {
    render();
    let closed = 0;
    component.closed.subscribe(() => closed++);
    page.querySelector('dialog')!.dispatchEvent(new Event('cancel'));
    expect(closed).toBe(1);
  });
});
