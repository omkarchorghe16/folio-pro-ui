import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LEGAL_PAGES, LegalKey, SITE_INFO } from '../../core/site/site-info';
import { InfoLayoutComponent } from '../../shared/components/info-layout/info-layout.component';

/** Disclaimer, privacy policy or terms: the route's `data.legal` picks the text from `SITE_INFO`. */
@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [InfoLayoutComponent],
  template: `
    <app-info-layout>
      <div class="page-shell">
        <div class="page-header">
          <div>
            <h1>{{ page.title }}</h1>
          </div>
        </div>
        <section class="card panel-block">
          @for (paragraph of paragraphs; track paragraph) {
            <p>{{ paragraph }}</p>
          }
        </section>
      </div>
    </app-info-layout>
  `,
  styles: [
    `
      .panel-block {
        padding: 22px;
        color: var(--color-text-muted);
        max-width: 70ch;
      }
      p {
        margin: 0 0 12px;
      }
    `,
  ],
})
export class LegalPageComponent {
  private readonly key = inject(ActivatedRoute).snapshot.data['legal'] as LegalKey;
  protected readonly page = LEGAL_PAGES.find((legal) => legal.key === this.key) ?? LEGAL_PAGES[0];
  protected readonly paragraphs = this.page.text(SITE_INFO);
}
