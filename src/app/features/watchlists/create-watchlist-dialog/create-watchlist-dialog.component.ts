import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { BackdropClickDirective } from '../../../shared/directives/backdrop-click.directive';

/** The Create watchlist popup: asks for a name that no list of the market has yet. */
@Component({
  selector: 'app-create-watchlist-dialog',
  standalone: true,
  imports: [BackdropClickDirective],
  templateUrl: './create-watchlist-dialog.component.html',
  styles: [':host { display:contents; }'],
})
export class CreateWatchlistDialogComponent {
  @Input({ required: true }) market: WatchlistMarket = 'US';
  @Input() existingNames: readonly string[] = [];
  @Output() readonly create = new EventEmitter<string>();
  @Output() readonly closed = new EventEmitter<void>();

  protected readonly name = signal('');
  protected readonly message = signal('');

  updateName(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.name.set(event.target.value);
      this.message.set('');
    }
  }

  submit(): void {
    const name = this.name().trim();
    if (!name) {
      this.message.set('Enter a name for the watchlist.');
      return;
    }
    if (this.existingNames.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
      this.message.set('A watchlist with this name already exists for the selected market.');
      return;
    }
    this.create.emit(name);
  }
}
