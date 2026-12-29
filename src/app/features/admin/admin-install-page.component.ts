import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IOS_APP_LINK } from '../../core/site/ios-app';
import { QrCodeComponent } from '../../shared/components/qr-code/qr-code.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';

/**
 * iPhone app (admin only): a QR code that opens the installed iOS app, never the website, and how to install the app. iOS allows no
 * install from a link without a paid Apple developer account, so the app is installed from the Mac.
 */
@Component({
  selector: 'app-admin-install-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [QrCodeComponent, RouterLink, ShellComponent],
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>iPhone app</h1>
            <p>Open Folio Pro on an iPhone with a scan, or install it from this Mac.</p>
          </div>
        </div>
        <section class="card install" aria-labelledby="open-heading">
          <h2 id="open-heading">Open the app</h2>
          <app-qr-code [value]="link" label="QR code that opens the Folio Pro app" />
          <p>Scan it with the iPhone's Camera and tap the Folio Pro label. The app opens, not the browser.</p>
        </section>
        <section class="card install" aria-labelledby="install-heading">
          <h2 id="install-heading">Install or update the app</h2>
          <p>If the scan finds nothing to open, the app is not on that iPhone yet, or it is an older version.</p>
          <ol>
            <li>Unlock the iPhone and keep it on the same Wi-Fi as the Mac.</li>
            <li>On the Mac, open the <strong>folio-pro-ios</strong> folder and double-click <strong>Install on iPhone.command</strong>.</li>
            <li>Repeat this every 7 days. Apple stops a free installation after that.</li>
          </ol>
          <p>This works for iPhones already paired with the Mac. Installing on anyone's iPhone from a link needs Apple's paid program.</p>
        </section>
      </div>
    </app-shell>
  `,
  styles: `
    .back-link {
      display: inline-block;
      margin-bottom: 10px;
      color: var(--color-link);
      font-size: var(--text-sm);
    }
    .install {
      display: grid;
      gap: var(--space-4);
      max-width: 680px;
      margin-bottom: var(--space-4);
      padding: 22px;
    }
    h2,
    p {
      margin: 0;
    }
    p,
    ol {
      color: var(--color-text-muted);
      font-size: var(--text-md);
      line-height: 1.5;
    }
    ol {
      margin: 0;
      padding-left: 20px;
    }
  `,
})
export class AdminInstallPageComponent {
  protected readonly link = IOS_APP_LINK;
}
