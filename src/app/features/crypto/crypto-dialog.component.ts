import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { CryptoGroup } from '../../core/crypto/crypto.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { CryptoCatalogService } from '../../core/crypto/crypto-catalog.service';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Adds a group of coins (Layer 1, DeFi…), or a coin with the groups it belongs to. */
@Component({
  selector: 'app-crypto-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="mode() === 'group' ? 'Add a group of coins' : 'Add a coin'" [dismissible]="!saving()" (closed)="closed.emit()">
      <form (submit)="save($event)" novalidate>
        @if (mode() === 'group') {
          <label
            >Group name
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
        } @else {
          <label
            >Ticker, such as BTC
            <input type="text" name="symbol" maxlength="30" autocomplete="off" [value]="symbol()" (input)="symbol.set(textOf($event))" />
          </label>
          <label
            >Coin name (optional)
            <input type="text" name="name" maxlength="200" autocomplete="off" [value]="name()" (input)="name.set(textOf($event))" />
          </label>
          <fieldset>
            <legend>Put it in</legend>
            @for (group of groups(); track group.id) {
              <label class="check-row">
                <input type="checkbox" [checked]="chosen().has(group.id)" (change)="toggle(group.id)" /> {{ group.name }}
              </label>
            } @empty {
              <p class="research-note">Add a group first.</p>
            }
          </fieldset>
        }
        <app-error-banner [message]="error()" />
        <footer>
          <button type="button" class="research-button" (click)="requestClose()">Cancel</button>
          <button type="submit" class="research-button primary" [disabled]="saving()">
            {{ saving() ? 'Adding…' : mode() === 'group' ? 'Add group' : 'Add coin' }}
          </button>
        </footer>
      </form>
    </app-dialog>
  `,
})
export class CryptoDialogComponent implements OnInit {
  readonly mode = input.required<'group' | 'coin'>();
  /** The groups a coin can be put in. */
  readonly groups = input<readonly CryptoGroup[]>([]);
  /** The group that is ticked at first, such as the one that is open. */
  readonly preselected = input<number | null>(null);
  readonly closed = output<void>();
  readonly added = output<void>();

  readonly name = signal('');
  readonly description = signal('');
  readonly symbol = signal('');
  readonly chosen = signal<ReadonlySet<number>>(new Set());
  readonly error = signal('');
  readonly saving = signal(false);

  private readonly catalogService = inject(CryptoCatalogService);

  ngOnInit(): void {
    const first = this.preselected();
    if (first !== null) {
      this.chosen.set(new Set([first]));
    }
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  toggle(groupId: number): void {
    this.chosen.update((ids) => {
      const next = new Set(ids);
      if (!next.delete(groupId)) {
        next.add(groupId);
      }
      return next;
    });
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const request = this.mode() === 'group' ? this.addGroup() : this.addCoin();
    if (!request) {
      return;
    }
    this.error.set('');
    this.saving.set(true);
    request.subscribe({
      next: () => this.added.emit(),
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error, this.mode() === 'group' ? 'The group could not be added.' : 'The coin could not be added.'));
      },
    });
  }

  requestClose(): void {
    if (!this.saving()) {
      this.closed.emit();
    }
  }

  private addGroup(): Observable<unknown> | null {
    const name = this.name().trim();
    if (!name) {
      this.error.set('Enter a group name.');
      return null;
    }
    return this.catalogService.addGroup({ name, description: this.description().trim() || null });
  }

  private addCoin(): Observable<unknown> | null {
    const symbol = this.symbol().trim().toUpperCase();
    if (!/^[A-Z0-9]{1,30}$/.test(symbol)) {
      this.error.set('Enter a ticker of letters and digits, such as BTC.');
      return null;
    }
    if (!this.chosen().size) {
      this.error.set('Choose at least one group for the coin.');
      return null;
    }
    return this.catalogService.addCoin({
      symbol,
      name: this.name().trim() || null,
      notes: null,
      categoryIds: [...this.chosen()],
    });
  }
}
