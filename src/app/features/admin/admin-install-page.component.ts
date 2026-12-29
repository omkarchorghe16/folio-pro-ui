import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { phoneAddress } from '../../core/site/phone-address';
import { QrCodeComponent } from '../../shared/components/qr-code/qr-code.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { browserStore } from '../../shared/state/browser-store';

/**
 * Install on a phone (admin only): a QR code of the open `/install` page, at an address other devices can reach. The address is
 * the one this page was opened at; on localhost, which a phone cannot open, the admin types the Mac's name once (kept in this browser).
 */
@Component({
  selector: 'app-admin-install-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, QrCodeComponent, RouterLink, ShellComponent],
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>Install on a phone</h1>
            <p>Scan the code with a phone's camera to add Folio Pro to its Home Screen. It installs the website, not the iOS app.</p>
          </div>
        </div>
        <section class="card install" aria-labelledby="code-heading">
          <h2 id="code-heading">QR code</h2>
          @if (link(); as url) {
            <app-qr-code [value]="url" label="QR code that opens the install page" />
            <a class="link" [href]="url" target="_blank" rel="noopener noreferrer">{{ url }}</a>
          } @else {
            <p role="status">Enter this Mac's name below to get the code. A phone cannot open a localhost address.</p>
          }
          <form (ngSubmit)="save()">
            <label for="phone-address">Address of this Mac</label>
            <div class="row">
              <input
                id="phone-address"
                name="address"
                type="text"
                autocomplete="off"
                autocapitalize="none"
                spellcheck="false"
                placeholder="My-MacBook.local"
                aria-describedby="address-hint"
                [attr.aria-invalid]="error() ? true : null"
                [ngModel]="typed()"
                (ngModelChange)="typed.set($event)"
              />
              <button type="submit" class="primary-button">Show code</button>
            </div>
            @if (error()) {
              <p class="error" role="alert">{{ error() }}</p>
            }
            <small id="address-hint">
              On the Mac: System Settings, General, Sharing. The name ending in .local is at the bottom, under Local hostname.
            </small>
          </form>
        </section>
        <section class="card install" aria-labelledby="know-heading">
          <h2 id="know-heading">Good to know</h2>
          <ul>
            <li>The phone must be on the same Wi-Fi as this Mac, and Folio Pro must be running on it.</li>
            <li>Everyone who scans the code needs their own account. The code holds no password.</li>
            <li>The address is not encrypted (http), so use it only on a Wi-Fi network you trust.</li>
            <li>A new version of the website shows by itself the next time it is opened.</li>
          </ul>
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
    .link {
      color: var(--color-link);
      overflow-wrap: anywhere;
    }
    form {
      display: grid;
      gap: var(--space-2);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    input {
      flex: 1 1 220px;
      min-width: 0;
      padding: 8px 10px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
      color: var(--color-text);
    }
    small,
    ul {
      color: var(--color-text-muted);
      font-size: var(--text-sm);
      line-height: 1.5;
    }
    ul {
      margin: 0;
      padding-left: 20px;
    }
    .error {
      color: var(--color-danger-text);
      font-size: var(--text-sm);
    }
  `,
})
export class AdminInstallPageComponent {
  private readonly saved = browserStore('phone-address', { address: '' });
  /** Where this page is open, when another device can open it too. */
  private readonly here = phoneAddress(inject(DOCUMENT).location.origin) ?? '';
  private readonly address = computed(() => this.saved.value().address || this.here);
  protected readonly link = computed(() => (this.address() ? `${this.address()}/install` : ''));
  protected readonly typed = signal(this.address());
  protected readonly error = signal('');

  protected save(): void {
    const address = phoneAddress(this.typed());
    if (!address) {
      this.error.set("Enter the Mac's name, for example My-MacBook.local. A localhost address works only on this Mac.");
      return;
    }
    this.error.set('');
    this.saved.update(() => ({ address }));
    this.typed.set(address);
  }
}
