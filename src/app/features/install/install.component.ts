import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InfoLayoutComponent } from '../../shared/components/info-layout/info-layout.component';

/**
 * The page the QR code of Admin > Install on a phone opens (open to everyone): how to add the website to the Home Screen. Its name,
 * icon and full screen mode come from `public/manifest.json` and the head of `index.html`.
 */
@Component({
  selector: 'app-install',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfoLayoutComponent, RouterLink],
  template: `
    <app-info-layout>
      <div class="page-shell">
        <div class="page-header">
          <div class="title">
            <img src="/app-icons/folio-pro-192.png" width="56" height="56" alt="" />
            <div>
              <h1>Install Folio Pro</h1>
              <p>Add it to your Home Screen. There is nothing to download. Its name there is Folio Web.</p>
            </div>
          </div>
        </div>
        <div class="list-grid">
          <section class="card steps" aria-labelledby="iphone-heading">
            <h2 id="iphone-heading">iPhone and iPad</h2>
            <ol>
              <li>Open this page in Safari.</li>
              <li>Tap the Share button. If you do not see it, tap the ••• button first.</li>
              <li>Choose <strong>Add to Home Screen</strong>. If it is not there, tap <strong>View More</strong> and scroll down.</li>
              <li>If you see <strong>Open as Web App</strong>, keep it on. Then tap <strong>Add</strong>.</li>
            </ol>
          </section>
          <section class="card steps" aria-labelledby="android-heading">
            <h2 id="android-heading">Android</h2>
            <ol>
              <li>Open this page in Chrome.</li>
              <li>Tap the ⋮ menu.</li>
              <li>Choose <strong>Add to Home screen</strong>, then <strong>Add</strong>.</li>
            </ol>
            <p>On a home network address, Android opens it in Chrome and not full screen.</p>
          </section>
        </div>
        <p class="note">
          Folio Pro opens only while the phone can reach the computer it runs on, for example on the same Wi-Fi. Sign in again after you
          close the app.
        </p>
        <a class="secondary-button" routerLink="/dashboard">Continue in the browser</a>
      </div>
    </app-info-layout>
  `,
  styles: `
    .title {
      display: flex;
      align-items: center;
      gap: var(--space-4);
    }
    img {
      border-radius: var(--radius-md);
    }
    .steps {
      padding: 22px;
    }
    h2 {
      margin: 0 0 var(--space-3);
    }
    ol {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding-left: 20px;
      line-height: 1.5;
    }
    .steps p,
    .note {
      color: var(--color-text-muted);
      font-size: var(--text-md);
      line-height: 1.5;
    }
  `,
})
export class InstallComponent {}
