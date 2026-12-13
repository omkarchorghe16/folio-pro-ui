import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';

/** The Create watchlist popup: asks for a name that no list of the market has yet. */
@Component({
  selector: 'app-create-watchlist-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
  templateUrl: './create-watchlist-dialog.component.html',
  styles: [':host { display:contents; }'],
})
export class CreateWatchlistDialogComponent {
  @Input({ required: true }) market: WatchlistMarket = 'US';
  @Input() existingNames: readonly string[] = [];
  @Output() readonly create = new EventEmitter<string>();
  @Output() readonly closed = new EventEmitter<void>();

  name = '';
  message = '';

  updateName(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.name = event.target.value;
      this.message = '';
    }
  }

  submit(): void {
    const name = this.name.trim();
    if (!name) {
      this.message = 'Enter a name for the watchlist.';
      return;
    }
    if (this.existingNames.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
      this.message = 'A watchlist with this name already exists for the selected market.';
      return;
    }
    this.create.emit(name);
  }
}
