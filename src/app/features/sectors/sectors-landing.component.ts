import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LatestAnalysis } from '../../core/ai/latest-analyses.service';
import { formatDate } from '../../core/preferences/display-format';
import { ResearchMarket, ResearchSector } from '../../core/sectors/sector-research.models';
import { LandingCardComponent, LandingRow } from '../../shared/components/landing/landing-card.component';
import { LatestAnalysesComponent } from '../../shared/components/landing/latest-analyses.component';

/** What the Sectors page shows before a sector is picked: favorites, the newest analyses and the sectors without one. */
@Component({
  selector: 'app-sectors-landing',
  standalone: true,
  imports: [LandingCardComponent, LatestAnalysesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="landing-cards">
      <app-landing-card
        class="wide columns"
        heading="Your favorite sectors"
        [rows]="favoriteRows()"
        [loading]="loading()"
        emptyText="No favorite sector yet. Press the star of a sector in the list."
        (opened)="sectorOpened.emit(+$event)"
      />
      <app-latest-analyses class="wide" area="SECTORS" [market]="market()" [titleOf]="titleOf" (opened)="openAnalysis($event)" />
      <app-landing-card
        class="wide columns"
        heading="Not analysed yet"
        hint="Open a sector and press Fetch AI to write its analysis."
        [rows]="missingRows()"
        [loading]="loading()"
        emptyText="Every sector has an analysis."
        (opened)="sectorOpened.emit(+$event)"
      />
    </div>
  `,
})
export class SectorsLandingComponent {
  readonly market = input.required<ResearchMarket>();
  readonly sectors = input.required<readonly ResearchSector[]>();
  /** In the order the person gave them. */
  readonly favorites = input.required<readonly ResearchSector[]>();
  readonly loading = input(false);
  readonly sectorOpened = output<number>();
  readonly industryOpened = output<{ sectorId: number; industryId: number }>();

  protected readonly favoriteRows = computed(() =>
    this.favorites().map((sector): LandingRow => ({
      id: `${sector.id}`,
      title: sector.name,
      value: sector.lastGeneratedAt ? `Analysed ${formatDate(sector.lastGeneratedAt)}` : undefined,
    })),
  );
  protected readonly missingRows = computed(() =>
    this.sectors()
      .filter((sector) => !sector.savedProviders.length)
      .map((sector): LandingRow => ({ id: `${sector.id}`, title: sector.name })),
  );

  protected readonly titleOf = ({ kind, name, sectorName }: LatestAnalysis): string | null =>
    !name ? null : kind === 'INDUSTRY' ? `${sectorName} › ${name}` : name;

  protected openAnalysis(analysis: LatestAnalysis): void {
    if (analysis.kind === 'INDUSTRY' && analysis.sectorId !== undefined) {
      this.industryOpened.emit({ sectorId: analysis.sectorId, industryId: +analysis.key });
    } else {
      this.sectorOpened.emit(+analysis.key);
    }
  }
}
