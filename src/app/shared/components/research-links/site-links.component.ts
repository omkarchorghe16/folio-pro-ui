import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface SiteLink {
  name: string;
  icon: string;
  url: string;
}

/**
 * One icon button per website, each opening in a new tab. The host adds no box, so the icons sit in the parent's row. Used by
 * `app-research-links` (stocks and ETFs) and `app-fund-research-links`, which leave out what an admin switched off.
 */
@Component({
  selector: 'app-site-links',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './site-links.component.scss',
  template: `
    @for (link of links(); track link.name) {
      <a
        class="site-icon-link"
        [href]="link.url"
        target="_blank"
        rel="noopener noreferrer"
        [title]="link.name"
        [attr.aria-label]="'Open ' + subject() + ' on ' + link.name + ' in a new tab'"
        ><img [src]="link.icon" alt="" width="18" height="18"
      /></a>
    }
  `,
})
export class SiteLinksComponent {
  readonly links = input.required<readonly SiteLink[]>();
  /** What the links are about, for a screen reader: a ticker or a fund's name. */
  readonly subject = input.required<string>();
}
