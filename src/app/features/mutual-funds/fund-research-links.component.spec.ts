import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { FundIds } from '../../shared/utils/research-links';
import { FundResearchLinksComponent } from './fund-research-links.component';

const ids = { slug: 'sample-fund-direct-growth', isin: 'INF000A01AA1' };

describe('FundResearchLinksComponent', () => {
  const getFund = vi.fn();
  let fixture: ComponentFixture<FundResearchLinksComponent>;
  const names = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].map((link) => link.title);

  async function render(fund: FundIds | null): Promise<void> {
    TestBed.configureTestingModule({ providers: [{ provide: MutualFundService, useValue: { getFund } }] });
    fixture = TestBed.createComponent(FundResearchLinksComponent);
    fixture.componentRef.setInput('schemeCode', '100001');
    fixture.componentRef.setInput('name', 'Sample Fund');
    fixture.componentRef.setInput('fund', fund);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => vi.clearAllMocks());

  it('shows the four websites of a fund and hides one that an admin switched off', async () => {
    await render(ids);
    expect(names()).toEqual(['Groww', 'Zerodha Coin', '5paisa', 'ClearTax']);
    expect(getFund).not.toHaveBeenCalled();

    TestBed.inject(FeatureFlagsService).features.set([{ key: 'link-fund-5paisa', label: '5paisa', isEnabled: false }]);
    fixture.detectChanges();
    expect(names()).toEqual(['Groww', 'Zerodha Coin', 'ClearTax']);
  });

  it('reads the ids from the catalog when the page does not have them', async () => {
    getFund.mockReturnValue(of(ids));
    await render(null);
    expect(getFund).toHaveBeenCalledExactlyOnceWith('100001');
    expect(names()).toHaveLength(4);
  });

  it('shows no icon when the fund cannot be read', async () => {
    getFund.mockReturnValue(throwError(() => new Error('down')));
    await render(null);
    expect(names()).toEqual([]);
  });
});
