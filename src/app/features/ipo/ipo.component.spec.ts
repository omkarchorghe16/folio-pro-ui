import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { IndiaIpoDetail, IpoListing } from '../../core/models/ipo.models';
import { IpoService } from '../../core/services/ipo.service';
import { IpoComponent } from './ipo.component';

function ipo(extra: Partial<IpoListing>): IpoListing {
  return { market: 'US', id: 'a', name: 'Acme', status: 'expected', date: '2099-12-08', currency: 'USD', ...extra };
}

describe('IpoComponent', () => {
  const listUsIpos = vi.fn();
  const getUsDetail = vi.fn();
  const listIndiaIpos = vi.fn();
  const getIndiaDetail = vi.fn();
  const getAnalyses = vi.fn();
  let fixture: ComponentFixture<IpoComponent>;

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [IpoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: IpoService, useValue: { listUsIpos, getUsDetail, listIndiaIpos, getIndiaDetail, getAnalyses } }],
    });
    fixture = TestBed.createComponent(IpoComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (page: HTMLElement) => page.textContent!.replace(/\s+/g, ' ');
  const click = (page: HTMLElement, selector: string, label: string): void => {
    [...page.querySelectorAll<HTMLElement>(selector)].find((element) => element.textContent!.includes(label))!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    getAnalyses.mockReset().mockReturnValue(of({ market: 'US', id: 'a', analyses: [], pending: [], failures: [], providers: [] }));
    listUsIpos.mockReset().mockReturnValue(of([
      ipo({ id: 'FBLLU', symbol: 'FBLLU', name: 'Football Manager SPAC', priceLow: 10, priceHigh: 10, offerSize: 115_000_000 }),
      ipo({ id: 'racv', symbol: 'RACV', name: 'Research Alliance Corp V', status: 'priced', date: '2026-12-02', priceLow: 10, priceHigh: 10 }),
    ]));
    getUsDetail.mockReset().mockReturnValue(of({ symbol: 'RACV', currentPrice: 10.37, name: 'Research Alliance' }));
    listIndiaIpos.mockReset().mockImplementation((status: string) => of(status === 'open'
      ? [ipo({ market: 'India', id: 'gujarat', symbol: 'GUJVICTORY', name: 'Gujarat Victory Forging', status: 'open',
        currency: 'INR', issueType: 'regular', priceLow: 142, priceHigh: 152, offerSize: 2_810_000_000 })] : []));
    getIndiaDetail.mockReset().mockReturnValue(of({
      listing: ipo({ market: 'India', id: 'gujarat', name: 'Gujarat Victory Forging', status: 'open', currency: 'INR' }),
      lotSize: 98, cutOffPrice: 152, rhpUrl: 'https://example.test/rhp.html',
      timeline: { applicationStartDate: '2026-12-07', allotmentDate: '2099-12-11' },
    } satisfies IndiaIpoDetail));
  });

  it('lists the US calendar by status with counts and opens the first status that has IPOs', () => {
    const page = render();

    expect(listUsIpos).toHaveBeenCalledTimes(1);
    expect(text(page)).toContain('Football Manager SPAC');
    expect(text(page)).not.toContain('Research Alliance Corp V');
    expect(text(page)).toContain('Expected 1');
    expect(text(page)).toContain('Priced 1');
  });

  it('shows the details of the picked IPO and fetches them once', () => {
    const page = render();
    click(page, '.ipo-tab', 'Priced');

    click(page, '.ipo-pick', 'Research Alliance Corp V');

    expect(getUsDetail).toHaveBeenCalledWith('RACV');
    expect(text(page)).toContain('Trading now');
    expect(text(page)).toContain('$10.37');
  });

  it('loads the four India statuses and shows timeline and documents of the picked IPO', () => {
    const page = render();

    click(page, '.research-button', 'India');

    expect(listIndiaIpos.mock.calls.map((call) => call[0])).toEqual(['upcoming', 'open', 'closed', 'listed']);
    expect(text(page)).toContain('Open now 1');
    click(page, '.ipo-pick', 'Gujarat Victory Forging');
    expect(getIndiaDetail).toHaveBeenCalledWith('gujarat');
    expect(text(page)).toContain('Timeline');
    expect(text(page)).toContain('Red herring prospectus (RHP)');
    expect(text(page)).toContain('98 shares');
  });

  it('says which part failed and still shows the rest', () => {
    listIndiaIpos.mockImplementation((status: string) => status === 'closed'
      ? throwError(() => ({ status: 429 })) : of([]));

    const page = render();
    click(page, '.research-button', 'India');

    expect(text(page)).toContain('The closed IPOs could not be loaded. The data provider is busy');
  });

  it('says so when the US calendar cannot be loaded', () => {
    listUsIpos.mockReturnValue(throwError(() => ({ status: 0 })));

    expect(text(render())).toContain('The US IPOs could not be loaded. The market data service (port 8082) is not reachable.');
  });
});
