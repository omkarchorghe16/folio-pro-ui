import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEGAL_PAGES } from '../../../core/site/site-info';

/** About and legal page links, shown in the app footer and on the sign-in and register pages. */
@Component({
  selector: 'app-legal-links',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="legal-links" aria-label="About and legal">
      <a routerLink="/about">About</a>
      @for (page of pages; track page.key) {
        <a [routerLink]="page.path">{{ page.title }}</a>
      }
    </nav>
  `,
  styles: [
    `
      .legal-links {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 16px;
        font-size: 12px;
      }
      a {
        color: var(--c-8d9ab0);
      }
      a:hover,
      a:focus-visible {
        color: var(--c-f3ce68);
      }
    `,
  ],
})
export class LegalLinksComponent {
  protected readonly pages = LEGAL_PAGES;
}
