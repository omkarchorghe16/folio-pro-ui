import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { MutualFundService } from '../../core/mutual-funds/mutual-fund.service';
import { SiteLinksComponent } from '../../shared/components/research-links/site-links.component';
import { FUND_GROUP, FundIds, fundResearchUrl, linkSwitch } from '../../shared/utils/research-links';

/**
 * The websites about a mutual fund, without those an admin switched off for the person's role (Admin > Page and website access). A page
 * that has the fund passes its ids; otherwise they are read from the fund catalog, and no icon shows when that fails.
 */
@Component({
  selector: 'app-fund-research-links',
  standalone: true,
  imports: [SiteLinksComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: inline-flex; flex-wrap: wrap; gap: var(--space-1); align-items: center; }',
  template: `<app-site-links [links]="links()" [subject]="name()" />`,
})
export class FundResearchLinksComponent {
  readonly schemeCode = input.required<string>();
  readonly name = input.required<string>();
  readonly fund = input<FundIds | null>(null);

  private readonly features = inject(FeatureFlagsService);
  private readonly service = inject(MutualFundService);
  private readonly source = computed(() => ({ schemeCode: this.schemeCode(), fund: this.fund() }));
  private readonly ids = toSignal<FundIds | null>(
    toObservable(this.source).pipe(
      switchMap(({ schemeCode, fund }) =>
        fund
          ? of(fund)
          : this.service.getFund(schemeCode).pipe(
              catchError(() => of(null)),
              // Never shows the links of the fund before.
              startWith(null),
            ),
      ),
    ),
  );

  readonly links = computed(() => {
    const ids = this.ids();
    return FUND_GROUP.sites
      .filter((site) => this.features.isEnabled(linkSwitch(FUND_GROUP, site)))
      .flatMap((site) => {
        const url = ids ? fundResearchUrl(site, ids) : null;
        return url ? [{ name: site.name, icon: site.icon, url }] : [];
      });
  });
}
