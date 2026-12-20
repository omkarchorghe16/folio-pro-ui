import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BRAND, SITE_INFO, appDownloads, companyRows } from '../../core/site/site-info';
import { SiteSettingsService } from '../../core/site/site-settings.service';
import { AnalysisPreviewComponent } from '../../shared/components/analysis-preview/analysis-preview.component';
import { BrandPointsComponent } from '../../shared/components/brand-points/brand-points.component';
import { InfoLayoutComponent } from '../../shared/components/info-layout/info-layout.component';
import { QrCodeComponent } from '../../shared/components/qr-code/qr-code.component';

/** About page: product text from `SITE_INFO`, company details and app downloads as the admin saved them. */
@Component({
  selector: 'app-about',
  standalone: true,
  imports: [InfoLayoutComponent, QrCodeComponent, RouterLink, BrandPointsComponent, AnalysisPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-info-layout>
      <div class="page-shell">
        <div class="page-header">
          <div>
            <h1>About {{ info.productName }}</h1>
            <p>{{ info.tagline }}</p>
          </div>
        </div>
        <div class="list-grid">
          <section class="card panel-block wide">
            <h3>{{ brand.headline }}</h3>
            <p>{{ brand.intro }}</p>
            <div class="what">
              <app-brand-points />
              <app-analysis-preview />
            </div>
          </section>
          <section class="card panel-block">
            <h3>Who we are</h3>
            @for (paragraph of info.about; track paragraph) {
              <p>{{ paragraph }}</p>
            }
            <p>
              <a routerLink="/disclaimer">Disclaimer</a> · <a routerLink="/privacy">Privacy policy</a> ·
              <a routerLink="/terms">Terms of use</a>
            </p>
          </section>
          @if (rows().length > 0) {
            <section class="card panel-block">
              <h3>Contact</h3>
              <dl class="company">
                @for (row of rows(); track row.label) {
                  <dt>{{ row.label }}</dt>
                  <dd>{{ row.value }}</dd>
                }
              </dl>
            </section>
          }
          @if (downloads().length > 0) {
            <section class="card panel-block">
              <h3>Get the app</h3>
              <div class="downloads">
                @for (app of downloads(); track app.store) {
                  <figure>
                    <app-qr-code [value]="app.url" [label]="'QR code for ' + app.store" />
                    <figcaption>
                      <a [href]="app.url" target="_blank" rel="noopener noreferrer">{{ app.store }}</a>
                    </figcaption>
                  </figure>
                }
              </div>
            </section>
          }
        </div>
      </div>
    </app-info-layout>
  `,
  styles: [
    `
      .panel-block {
        padding: 22px;
        color: var(--color-text-muted);
      }
      .panel-block h3 {
        margin: 0 0 12px;
        color: var(--color-text);
      }
      .wide {
        grid-column: 1 / -1;
      }
      .what {
        display: grid;
        grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
        gap: 28px;
        align-items: start;
      }
      @media (max-width: 800px) {
        .what {
          grid-template-columns: 1fr;
        }
      }
      .company {
        display: grid;
        grid-template-columns: max-content 1fr;
        gap: 8px 16px;
        margin: 0;
      }
      .company dt {
        color: var(--c-a6a6af);
      }
      .company dd {
        margin: 0;
        color: var(--color-text);
        overflow-wrap: anywhere;
      }
      .downloads {
        display: flex;
        flex-wrap: wrap;
        gap: 24px;
      }
      figure {
        margin: 0;
        display: grid;
        justify-items: center;
        gap: 8px;
      }
    `,
  ],
})
export class AboutComponent implements OnInit {
  private readonly site = inject(SiteSettingsService);
  protected readonly info = SITE_INFO;
  protected readonly brand = BRAND;
  protected readonly rows = computed(() => companyRows(this.site.settings()));
  protected readonly downloads = computed(() => appDownloads(this.site.settings()));

  ngOnInit(): void {
    this.site.ensureLoaded().subscribe();
  }
}
