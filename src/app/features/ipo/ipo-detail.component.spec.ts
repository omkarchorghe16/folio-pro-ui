import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { IpoListing } from '../../core/ipo/ipo.models';
import { IpoService } from '../../core/ipo/ipo.service';
import { IpoDetailComponent } from './ipo-detail.component';

describe('IpoDetailComponent', () => {
  const labels = (market: 'US' | 'INDIA', off: string[]) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: IpoService, useValue: { getUsDetail: () => NEVER, getIndiaDetail: () => NEVER } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (key: string) => !off.includes(key) } },
      ],
    }).overrideComponent(IpoDetailComponent, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(IpoDetailComponent);
    fixture.componentRef.setInput('listing', { id: '1', market, name: 'Alpha & Co', currency: 'USD' } as IpoListing);
    return fixture.componentInstance.links();
  };

  it('has a Google search for each market, with the name of the company in its address', () => {
    expect(labels('US', []).at(-1)).toEqual({
      label: 'News and discussion',
      url: 'https://www.google.com/search?q=Alpha%20%26%20Co+IPO+prospectus+review',
    });
    expect(labels('INDIA', []).at(-1)).toEqual({
      label: 'Reviews, GMP and subscription news',
      url: 'https://www.google.com/search?q=Alpha%20%26%20Co+IPO+review+GMP+subscription',
    });
  });

  it('leaves out the search an admin switched off, for that market only', () => {
    expect(labels('US', ['link-ipo-us-google']).map(({ label }) => label)).toEqual(['SEC filings (EDGAR)']);
    expect(labels('INDIA', ['link-ipo-us-google']).length).toBe(1);
    expect(labels('INDIA', ['link-ipo-india-google'])).toEqual([]);
  });
});
