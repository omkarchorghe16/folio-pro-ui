import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SectorOutlook } from '../../core/sectors/sector-research.models';
import { hasOutlookParts } from './sector-sections';
import { BUCKET_NAMES, CYCLE_NAMES, DIRECTION_NAMES, LEVELS, LEVEL_NAMES, NATURE_NAMES, STAGES, STAGE_NAMES } from './sector-labels';

/** Life cycle, demand, regulation, opportunities and risk map; the verdict is shown at the top of the report. Styles: src/styles. */
@Component({
  selector: 'app-sector-outlook',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sector-outlook.component.html',
  // The cards join the parent's grid.
  styles: [':host { display:contents; }'],
})
export class SectorOutlookComponent {
  readonly data = input.required<SectorOutlook>();
  readonly stages = STAGES;
  readonly stageNames = STAGE_NAMES;
  readonly natureNames = NATURE_NAMES;
  readonly cycleNames = CYCLE_NAMES;
  readonly directionNames = DIRECTION_NAMES;
  readonly levelNames = LEVEL_NAMES;

  readonly hasContent = computed(() => hasOutlookParts(this.data()));

  readonly buckets = computed(() =>
    Object.entries(BUCKET_NAMES).map(([bucket, name]) => ({
      name,
      items: this.data().opportunities.filter((item) => item.bucket === bucket),
    })),
  );

  /** High first. */
  readonly riskColumns = computed(() =>
    [...LEVELS].reverse().map((level) => ({
      level,
      risks: this.data().riskMap.filter((risk) => risk.level === level),
    })),
  );
}
