import { ChangeDetectionStrategy, Component, Input, OnChanges, signal } from '@angular/core';

/** A QR code of `value`, drawn in the browser (the `qrcode` library loads only when one is shown). */
@Component({
  selector: 'app-qr-code',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `@if (image()) {
    <img [src]="image()" width="140" height="140" [alt]="label" />
  }`,
  styles: [
    `
      img {
        display: block;
        background: #fff;
        padding: 6px;
        border-radius: var(--radius-md);
      }
    `,
  ],
})
export class QrCodeComponent implements OnChanges {
  @Input({ required: true }) value = '';
  @Input() label = 'QR code';
  protected readonly image = signal('');

  async ngOnChanges(): Promise<void> {
    const value = this.value;
    try {
      const { toDataURL } = await import('qrcode');
      const url = await toDataURL(value, { margin: 1, width: 280 });
      if (value === this.value) this.image.set(url);
    } catch {
      this.image.set('');
    }
  }
}
