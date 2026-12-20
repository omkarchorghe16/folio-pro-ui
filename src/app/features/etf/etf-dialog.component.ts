import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { EtfMarket } from '../../core/etf/etf.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Adds an ETF type (S&P 500, Gold…) to one market. The ETFs in it come from the CSV import. */
@Component({
  selector: 'app-etf-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog
      [heading]="'Add ' + (market() === 'India' ? 'an India' : 'a US') + ' ETF type'"
      [dismissible]="!saving()"
      (closed)="closed.emit()"
    >
      <p>Put the ETFs in it by importing a CSV whose first row names the type, with the symbols below.</p>
      <form (submit)="save($event)" novalidate>
        <label
          >ETF type name
          <input type="text" name="name" maxlength="100" autocomplete="off" [value]="name()" (input)="name.set(textOf($event))" />
        </label>
        <label
          >Short description (optional)
          <input
            type="text"
            name="description"
            maxlength="500"
            autocomplete="off"
            [value]="description()"
            (input)="description.set(textOf($event))"
          />
        </label>
        <app-error-banner [message]="error()" />
        <footer>
          <button type="button" class="research-button" (click)="requestClose()">Cancel</button>
          <button type="submit" class="research-button primary" [disabled]="saving()">{{ saving() ? 'Adding…' : 'Add ETF type' }}</button>
        </footer>
      </form>
    </app-dialog>
  `,
})
export class EtfDialogComponent {
  readonly market = input.required<EtfMarket>();
  readonly closed = output<void>();
  readonly added = output<void>();

  readonly name = signal('');
  readonly description = signal('');
  readonly error = signal('');
  readonly saving = signal(false);

  private readonly etfCatalogService = inject(EtfCatalogService);

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const name = this.name().trim();
    if (!name) {
      this.error.set('Enter an ETF type name.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    this.etfCatalogService.addGroup(this.market(), { kind: 'TYPE', name, description: this.description().trim() || null }).subscribe({
      next: () => this.added.emit(),
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error, 'The ETF type could not be added.'));
      },
    });
  }

  requestClose(): void {
    if (!this.saving()) {
      this.closed.emit();
    }
  }
}
