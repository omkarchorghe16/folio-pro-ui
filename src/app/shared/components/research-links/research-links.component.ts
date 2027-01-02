import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FeatureFlagsService } from '../../../core/features/feature-flags.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { linkSwitch, researchGroup, researchUrl } from '../../utils/research-links';
import { SiteLinksComponent } from './site-links.component';

/** The research websites for a ticker, without those an admin switched off for the person's role (Admin > Page and website access). */
@Component({
  selector: 'app-research-links',
  standalone: true,
  imports: [SiteLinksComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: contents; }',
  template: `<app-site-links [links]="links()" [subject]="symbol()" />`,
})
export class ResearchLinksComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly symbol = input.required<string>();
  readonly name = input<string | null | undefined>(null);
  readonly isEtf = input(false);
  /** The listing exchange as the symbol list names it, when known. */
  readonly exchange = input<string | null>(null);

  private readonly features = inject(FeatureFlagsService);

  readonly links = computed(() => {
    const group = researchGroup(this.market(), this.isEtf());
    return group.sites
      .filter((site) => this.features.isEnabled(linkSwitch(group, site)))
      .map((site) => ({
        name: site.name,
        icon: site.icon,
        url: researchUrl(this.market(), site, { symbol: this.symbol(), name: this.name() }, this.exchange()),
      }));
  });
}
