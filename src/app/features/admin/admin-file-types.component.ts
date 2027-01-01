import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HoldingsFileService, HoldingsFileSwitch } from '../../core/portfolio/holdings-file.service';
import { researchErrorMessage } from '../../core/sectors/sector-research.service';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Which file types Import from a file on the Portfolio page accepts (admin only). Every type is on until it is switched off. */
@Component({
  selector: 'app-admin-file-types',
  standalone: true,
  imports: [ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" aria-labelledby="file-types-heading">
      <h2 id="file-types-heading">Files for the import of holdings</h2>
      <p>What people can send on the Portfolio page for AI to read. PNG and WebP count as screenshots, JPEG as photos.</p>
      <app-error-banner [message]="error()" />
      @for (item of types(); track item.type) {
        <label>
          <input type="checkbox" [checked]="item.enabled" [disabled]="busy()" (change)="toggle(item, $event)" />
          {{ item.name }}
        </label>
      }
    </section>
  `,
  styles: `
    .card {
      display: grid;
      gap: var(--space-3);
      max-width: 680px;
      margin-top: var(--space-4);
      padding: var(--space-5);
    }
    h2,
    p {
      margin: 0;
    }
    h2 {
      font-size: 1.1rem;
    }
    p {
      color: var(--color-text-muted);
      font-size: var(--text-sm);
    }
    label {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
  `,
})
export class AdminFileTypesComponent implements OnInit {
  protected readonly types = signal<HoldingsFileSwitch[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private readonly files = inject(HoldingsFileService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.files
      .listTypes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => this.types.set(types),
        error: (failure: unknown) => this.error.set(researchErrorMessage(failure, 'The file types could not be loaded.')),
      });
  }

  protected toggle(item: HoldingsFileSwitch, event: Event): void {
    const box = event.target as HTMLInputElement;
    this.busy.set(true);
    this.error.set('');
    this.files
      .setType(item.type, box.checked)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => {
          this.types.set(types);
          this.busy.set(false);
        },
        error: (failure: unknown) => {
          box.checked = item.enabled;
          this.busy.set(false);
          this.error.set(researchErrorMessage(failure, 'The change could not be saved.'));
        },
      });
  }
}
