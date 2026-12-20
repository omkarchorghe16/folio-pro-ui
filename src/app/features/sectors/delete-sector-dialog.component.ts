import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { ResearchMarket, ResearchSector } from '../../core/sectors/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Asks an admin to confirm, then removes the sector, its industries and their saved analyses for every user. */
@Component({
  selector: 'app-delete-sector-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [heading]="'Delete ' + sector().name + '?'" [dismissible]="!deleting()" (closed)="closed.emit()">
      <p>Are you sure you want to delete this {{ market() === 'INDIA' ? 'India' : 'US' }} sector? Its industries and all
        saved analyses go with it, for every user. This cannot be undone.</p>
      <app-error-banner [message]="error()" />
      <ng-container dialog-actions>
        <button type="button" class="research-button" (click)="requestClose()">No, keep it</button>
        <button type="button" class="research-button primary" [disabled]="deleting()" (click)="confirm()">
          {{ deleting() ? 'Deleting…' : 'Yes, delete' }}</button>
      </ng-container>
    </app-dialog>
  `,
})
export class DeleteSectorDialogComponent {
  readonly sector = input.required<ResearchSector>();
  readonly market = input.required<ResearchMarket>();
  readonly closed = output<void>();
  readonly deleted = output<ResearchSector>();

  readonly error = signal('');
  readonly deleting = signal(false);

  private readonly service = inject(SectorResearchService);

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

  requestClose(): void {
    if (!this.deleting()) {
      this.closed.emit();
    }
  }
}
