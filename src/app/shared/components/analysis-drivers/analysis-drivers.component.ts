import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TONE_OF_EFFECT } from '../../utils/analysis-tone';
import { LevelMeterComponent } from '../analysis-visuals/level-meter.component';
import { SplitStripComponent, StripPart } from '../analysis-visuals/split-strip.component';

export interface AnalysisDriver {
  title: string;
  effect: 'TAILWIND' | 'HEADWIND' | 'NEUTRAL';
  impact: string;
  detail: string | null;
}

const EFFECTS = [
  { effect: 'TAILWIND', heading: '▲ Tailwinds', legend: 'help' },
  { effect: 'HEADWIND', heading: '▼ Headwinds', legend: 'hurt' },
  { effect: 'NEUTRAL', heading: '● Neutral', legend: 'neutral' },
] as const;
const IMPACTS = ['HIGH', 'MEDIUM', 'LOW'];

/** What helps or hurts the subject of an AI analysis: tailwinds (green) stand beside headwinds (red), the strongest first. Styles: src/styles/_analysis-tone.scss. */
@Component({
  selector: 'app-analysis-drivers',
  standalone: true,
  imports: [LevelMeterComponent, SplitStripComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (drivers().length) {
      <section class="card research-card">
        <h4>{{ heading() }}</h4>
        <app-split-strip [parts]="parts()" />
        <div class="sides">
          @for (side of sides(); track side.effect) {
            <div class="side" [attr.data-tone]="tones[side.effect]">
              <h4>{{ side.heading }}</h4>
              <ul class="ipo-ai-list">
                @for (item of side.drivers; track $index) {
                  <li [attr.data-tone]="tones[item.effect]">
                    <div class="head">
                      {{ item.title }} <app-level-meter [level]="item.impact" [tone]="tones[item.effect]" suffix="impact" />
                    </div>
                    @if (item.detail) {
                      <div class="note">{{ item.detail }}</div>
                    }
                  </li>
                }
              </ul>
            </div>
          }
        </div>
      </section>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .sides {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
        gap: var(--space-4);
      }
      .side .ipo-ai-list {
        grid-template-columns: 1fr;
      }
    `,
  ],
})
export class AnalysisDriversComponent {
  readonly drivers = input.required<readonly AnalysisDriver[]>();
  readonly heading = input('What moves it');

  protected readonly tones = TONE_OF_EFFECT;
  protected readonly sides = computed(() => {
    const rank = (driver: AnalysisDriver) => (IMPACTS.indexOf(driver.impact.toUpperCase()) + 4) % 4;
    return EFFECTS.map((side) => ({
      ...side,
      drivers: this.drivers()
        .filter((driver) => driver.effect === side.effect)
        .sort((first, second) => rank(first) - rank(second)),
    })).filter((side) => side.drivers.length);
  });
  protected readonly parts = computed<StripPart[]>(() =>
    this.sides().map(({ effect, legend, drivers }) => ({
      text: `${drivers.length} ${legend}`,
      value: drivers.length,
      tone: TONE_OF_EFFECT[effect],
    })),
  );
}
