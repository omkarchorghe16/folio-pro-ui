import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal, viewChild,
} from '@angular/core';
import { ResearchMarket, ResearchSector } from '../../core/sectors/sector-research.models';
import { SectorResearchService, researchErrorMessage } from '../../core/sectors/sector-research.service';

/** Adds a missing sector to one market, or an industry to a sector. Shared by all users; it cannot be changed. */
@Component({
  selector: 'app-add-sector-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="research-dialog" aria-labelledby="add-sector-title" (cancel)="requestClose($event)">
      <h2 id="add-sector-title">{{ sector()
        ? 'Add an industry to ' + sector()!.name
        : 'Add a ' + (market() === 'INDIA' ? 'India' : 'US') + ' sector' }}</h2>
      <p>Check the spelling: {{ sector() ? 'an industry' : 'a sector' }} cannot be renamed. The name is checked first: anything that is not a real {{ sector() ? 'industry' : 'sector or industry' }} is refused.</p>
      <form (submit)="save($event)" novalidate>
        <label>{{ sector() ? 'Industry' : 'Sector' }} name
          <input type="text" maxlength="80" autocomplete="off" [value]="name()" (input)="name.set(textOf($event))">
        </label>
        <label>Short description (optional)
          <input type="text" maxlength="300" autocomplete="off" [value]="description()" (input)="description.set(textOf($event))">
        </label>
        @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
        <footer>
          <button type="button" class="research-button" (click)="requestClose()">Cancel</button>
          <button type="submit" class="research-button primary" [disabled]="saving()">{{ saving() ? 'Checking the name…' : sector() ? 'Add industry' : 'Add sector' }}</button>
        </footer>
      </form>
    </dialog>
  `,
})
export class AddSectorDialogComponent implements AfterViewInit {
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
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
  }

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

  requestClose(event?: Event): void {
    event?.preventDefault();
    if (!this.saving()) {
      this.closed.emit();
    }
  }
}
