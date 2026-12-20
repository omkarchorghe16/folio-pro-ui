import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal, viewChild,
} from '@angular/core';
import { ResearchMarket, ResearchSector } from '../../core/sectors/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';

/** Asks an admin to confirm, then removes the sector, its industries and their saved analyses for every user. */
@Component({
  selector: 'app-delete-sector-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="research-dialog" aria-labelledby="delete-sector-title" (cancel)="requestClose($event)">
      <h2 id="delete-sector-title">Delete {{ sector().name }}?</h2>
      <p>Are you sure you want to delete this {{ market() === 'INDIA' ? 'India' : 'US' }} sector? Its industries and all
        saved analyses go with it, for every user. This cannot be undone.</p>
      @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
      <footer>
        <button type="button" class="research-button" (click)="requestClose()">No, keep it</button>
        <button type="button" class="research-button primary" [disabled]="deleting()" (click)="confirm()">
          {{ deleting() ? 'Deleting…' : 'Yes, delete' }}</button>
      </footer>
    </dialog>
  `,
})
export class DeleteSectorDialogComponent implements AfterViewInit {
  readonly sector = input.required<ResearchSector>();
  readonly market = input.required<ResearchMarket>();
  readonly closed = output<void>();
  readonly deleted = output<ResearchSector>();

  readonly error = signal('');
  readonly deleting = signal(false);

  private readonly service = inject(SectorResearchService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
  }

  confirm(): void {
    if (this.deleting()) {
      return;
    }
    this.error.set('');
    this.deleting.set(true);
    const sector = this.sector();
    this.service.deleteSector(sector.id, this.market()).subscribe({
      next: () => this.deleted.emit(sector),
      error: (error: unknown) => {
        this.deleting.set(false);
        this.error.set(researchErrorMessage(error, 'The sector could not be deleted.'));
      },
    });
  }

  requestClose(event?: Event): void {
    event?.preventDefault();
    if (!this.deleting()) {
      this.closed.emit();
    }
  }
}
