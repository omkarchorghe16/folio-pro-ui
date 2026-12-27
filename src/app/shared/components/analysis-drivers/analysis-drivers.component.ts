import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TONE_OF_EFFECT } from '../../utils/analysis-tone';

export interface AnalysisDriver {
  title: string;
  effect: 'TAILWIND' | 'HEADWIND' | 'NEUTRAL';
  impact: string;
  detail: string | null;
}

const EFFECT_LABELS = { TAILWIND: '▲ Tailwind', HEADWIND: '▼ Headwind', NEUTRAL: '● Neutral' } as const;

/** What helps or hurts the subject of an AI analysis: a tailwind is green, a headwind red. Styles: src/styles/_analysis-tone.scss. */
@Component({
  selector: 'app-analysis-drivers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (drivers().length) {
      <section class="card research-card">
        <h4>{{ heading() }}</h4>
        <ul class="ipo-ai-list">
          @for (item of drivers(); track $index) {
            <li [attr.data-tone]="tones[item.effect]">
              <div class="head">
                {{ item.title }}
                <span class="tone-chip" [attr.data-tone]="tones[item.effect]">{{ labels[item.effect] }}</span>
              </div>
              <div class="tile-note">{{ item.impact.toLowerCase() }} impact</div>
              @if (item.detail) {
                <div class="note">{{ item.detail }}</div>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: [':host { display: block; }'],
})
export class AnalysisDriversComponent {
  readonly drivers = input.required<readonly AnalysisDriver[]>();
  readonly heading = input('What moves it');

  protected readonly labels = EFFECT_LABELS;
  protected readonly tones = TONE_OF_EFFECT;
}
