import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { researchSites, researchUrl } from '../../utils/research-links';

/**
 * One icon button per research site for a ticker, each opening in a new tab. The host adds no box, so the icons sit
 * in the parent's row.
 */
@Component({
  selector: 'app-research-links',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './research-links.component.scss',
  template: `
    @for (link of links(); track link.name) {
      <a
        class="site-icon-link"
        [href]="link.url"
        target="_blank"
        rel="noopener noreferrer"
        [title]="link.name"
        [attr.aria-label]="'Open ' + symbol() + ' on ' + link.name + ' in a new tab'"
        ><img [src]="link.icon" alt="" width="18" height="18"
      /></a>
    }
  `,
})
export class ResearchLinksComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly symbol = input.required<string>();
  readonly name = input<string | null | undefined>(null);
  readonly isEtf = input(false);
  /** The US listing exchange as the symbol directory names it, when known. */
  readonly exchange = input<string | null>(null);

  readonly links = computed(() =>
    researchSites(this.market(), this.isEtf()).map((site) => ({
      name: site.name,
      icon: site.icon,
      url: researchUrl(this.market(), site, { symbol: this.symbol(), name: this.name() }, this.exchange()),
    })),
  );
}
