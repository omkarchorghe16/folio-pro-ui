import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AnalysisTone } from '../../utils/analysis-tone';
import { LevelMeterComponent } from './level-meter.component';
import { SplitStripComponent, StripPart } from './split-strip.component';

export interface RatedRisk {
  title: string;
  level: string;
  detail: string | null;
}

const LEVELS: readonly { level: string; tone: AnalysisTone }[] = [
  { level: 'HIGH', tone: 'bad' },
  { level: 'MEDIUM', tone: 'mid' },
  { level: 'LOW', tone: 'good' },
];

/** The risks of an AI analysis, the highest first: how many of each level, then a card for each with its level as a meter. */
@Component({
  selector: 'app-risk-ladder',
  standalone: true,
  imports: [LevelMeterComponent, SplitStripComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card research-card">
      <h4>Risks</h4>
      <app-split-strip [parts]="parts()" />
      <ul class="ipo-ai-list">
        @for (item of sorted(); track $index) {
          <li [attr.data-tone]="item.tone">
            <div class="head">{{ item.title }} <app-level-meter [level]="item.level" [tone]="item.tone" /></div>
            @if (item.detail) {
              <div class="note">{{ item.detail }}</div>
            }
          </li>
        }
      </ul>
    </section>
  `,
  styles: [':host { display: block; }'],
})
export class RiskLadderComponent {
  readonly risks = input.required<readonly RatedRisk[]>();

  protected readonly parts = computed<StripPart[]>(() =>
    LEVELS.map(({ level, tone }) => {
      const count = this.risks().filter((risk) => risk.level === level).length;
      return { text: `${count} ${level.toLowerCase()}`, value: count, tone };
    }),
  );

  protected readonly sorted = computed(() => {
    const rank = (risk: RatedRisk) => (LEVELS.findIndex(({ level }) => level === risk.level) + LEVELS.length + 1) % (LEVELS.length + 1);
    return [...this.risks()]
      .sort((first, second) => rank(first) - rank(second))
      .map((risk) => ({ ...risk, tone: LEVELS.find(({ level }) => level === risk.level)?.tone ?? null }));
  });
}
