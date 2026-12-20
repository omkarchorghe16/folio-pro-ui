import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { ResearchMarket, ResearchSector } from '../../core/sectors/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** Adds a missing sector to one market, or an industry to a sector. Shared by all users; it cannot be changed. */
@Component({
  selector: 'app-add-sector-dialog',
  standalone: true,
  imports: [DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog
      [heading]="sector() ? 'Add an industry to ' + sector()!.name : 'Add a ' + (market() === 'INDIA' ? 'India' : 'US') + ' sector'"
      [dismissible]="!saving()"
      (closed)="closed.emit()"
    >
      <p>
        Check the spelling: {{ sector() ? 'an industry' : 'a sector' }} cannot be renamed. The name is checked first: anything that is not a
        real {{ sector() ? 'industry' : 'sector or industry' }} is refused.
      </p>
      <form (submit)="save($event)" novalidate>
        <label
          >{{ sector() ? 'Industry' : 'Sector' }} name
          <input type="text" maxlength="80" autocomplete="off" [value]="name()" (input)="name.set(textOf($event))" />
        </label>
        <label
          >Short description (optional)
          <input type="text" maxlength="300" autocomplete="off" [value]="description()" (input)="description.set(textOf($event))" />
        </label>
        <app-error-banner [message]="error()" />
        <footer>
          <button type="button" class="research-button" (click)="requestClose()">Cancel</button>
          <button type="submit" class="research-button primary" [disabled]="saving()">
            {{ saving() ? 'Checking the name…' : sector() ? 'Add industry' : 'Add sector' }}
          </button>
        </footer>
      </form>
    </app-dialog>
  `,
})
export class AddSectorDialogComponent {
  readonly market = input.required<ResearchMarket>();
  /** Set to add an industry to this sector instead of a sector. */
  readonly sector = input<ResearchSector | null>(null);
  readonly closed = output<void>();
  readonly added = output<ResearchSector>();

  readonly name = signal('');
  readonly description = signal('');
  readonly error = signal('');
  readonly saving = signal(false);

  private readonly sectorResearchService = inject(SectorResearchService);

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  save(event: Event): void {
    event.preventDefault();
    const name = this.name().trim();
    if (this.saving()) {
      return;
    }
    if (!name) {
      this.error.set(`Enter ${this.sector() ? 'an industry' : 'a sector'} name.`);
      return;
    }
    this.error.set('');
    this.saving.set(true);
    const description = this.description().trim() || null;
    const sector = this.sector();
    const request = { market: this.market(), name, description };
    const create$ = sector
      ? this.sectorResearchService.createIndustry(sector.id, request)
      : this.sectorResearchService.createSector(request);
    create$.subscribe({
      next: (created) => this.added.emit(created),
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(researchErrorMessage(error, `The ${sector ? 'industry' : 'sector'} could not be added.`));
      },
    });
  }

  requestClose(): void {
    if (!this.saving()) {
      this.closed.emit();
    }
  }
}
