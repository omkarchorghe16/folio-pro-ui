import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

/**
 * Shows a recovery code once, with Copy and Download, and a box the person ticks when it is saved. The code is the only way
 * to reset a forgotten password without email and the service keeps just a hash of it, so it cannot be shown again.
 */
@Component({
  selector: 'app-recovery-code',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="recovery" aria-labelledby="recovery-heading">
      <h2 id="recovery-heading">{{ heading() }}</h2>
      <p class="why">
        If you forget your password, this code and your email let you choose a new one. It is shown only now and we cannot show it again.
        Keep it somewhere safe, such as a password manager. Anyone who has it can reset your password.
      </p>
      <p class="code" aria-label="Your recovery code">
        <code>{{ code() }}</code>
      </p>
      <div class="actions">
        <button type="button" class="research-button" (click)="copy()">{{ copied() ? 'Copied' : 'Copy' }}</button>
        <button type="button" class="research-button" (click)="download()">Download</button>
      </div>
      <p class="sr-only" role="status">{{ copied() ? 'The recovery code was copied.' : '' }}</p>
      <label class="saved-box">
        <input type="checkbox" [checked]="saved()" (change)="toggle($event)" />
        I have saved my recovery code
      </label>
    </section>
  `,
  styles: `
    .recovery {
      display: grid;
      gap: 12px;
    }
    h2 {
      margin: 0;
      font-size: 18px;
    }
    .why {
      margin: 0;
      color: var(--color-text-muted);
      font-size: 13px;
      line-height: 1.5;
    }
    .code {
      margin: 0;
      padding: 14px;
      text-align: center;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface-sunken);
    }
    code {
      color: var(--color-text-strong);
      font-size: 22px;
      font-weight: 700;
      letter-spacing: 2px;
      user-select: all;
    }
    .actions {
      display: flex;
      gap: 8px;
    }
    .saved-box {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: var(--color-text-strong);
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
  `,
})
export class RecoveryCodeComponent {
  readonly code = input.required<string>();
  readonly heading = input('Your recovery code');
  /** Emits true when the box is ticked and false when it is cleared, so the page can hold back its Continue button. */
  readonly confirmed = output<boolean>();

  protected readonly copied = signal(false);
  protected readonly saved = signal(false);

  protected copy(): void {
    void navigator.clipboard?.writeText(this.code()).then(() => this.copied.set(true));
  }

  protected download(): void {
    const text = `Folio Pro recovery code\n\n${this.code()}\n\nUse it with your email on the Forgot password page to choose a new password.\nKeep this file private.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'folio-pro-recovery-code.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  protected toggle(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.saved.set(checked);
    this.confirmed.emit(checked);
  }
}
