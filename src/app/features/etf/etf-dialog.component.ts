import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal, viewChild,
} from '@angular/core';
import { EtfMarket } from '../../core/models/etf.models';
import { apiErrorMessage } from '../../core/services/api-error';
import { EtfCatalogService } from '../../core/services/etf-catalog.service';

/** Adds an ETF type (S&P 500, Gold…) to one market. The ETFs in it come from the CSV import. */
@Component({
  selector: 'app-etf-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="research-dialog" aria-labelledby="etf-dialog-title" (cancel)="requestClose($event)">
      <h2 id="etf-dialog-title">Add {{ market() === 'India' ? 'an India' : 'a US' }} ETF type</h2>
      <p>Put the ETFs in it by importing a CSV whose first row names the type, with the symbols below.</p>
      <form (submit)="save($event)" novalidate>
        <label>ETF type name
          <input type="text" name="name" maxlength="100" autocomplete="off" [value]="name()" (input)="name.set(textOf($event))">
        </label>
        <label>Short description (optional)
          <input type="text" name="description" maxlength="500" autocomplete="off" [value]="description()"
            (input)="description.set(textOf($event))">
        </label>
        @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
        <footer>
          <button type="button" class="research-button" (click)="requestClose()">Cancel</button>
          <button type="submit" class="research-button primary" [disabled]="saving()">{{ saving() ? 'Adding…' : 'Add ETF type' }}</button>
        </footer>
      </form>
    </dialog>
  `,
})
export class EtfDialogComponent implements AfterViewInit {
  readonly market = input.required<EtfMarket>();
  readonly closed = output<void>();
  readonly added = output<void>();

  readonly name = signal('');
  readonly description = signal('');
  readonly error = signal('');
  readonly saving = signal(false);

  private readonly etfCatalogService = inject(EtfCatalogService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal?.();
  }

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
    this.etfCatalogService.addGroup(this.market(), { kind: 'TYPE', name, description: this.description().trim() || null })
      .subscribe({
        next: () => this.added.emit(),
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(error, 'The ETF type could not be added.'));
        },
      });
  }

  requestClose(event?: Event): void {
    event?.preventDefault();
    if (!this.saving()) {
      this.closed.emit();
    }
  }
}
