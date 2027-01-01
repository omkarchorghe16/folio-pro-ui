import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BadgeComponent } from '../../../shared/ui/badge.component';
import { gainClass } from '../../dashboard/dashboard-format';
import { Pattern } from './pattern';

/** Habits that cost money, each with what was found. A line opens to what is behind it. */
@Component({
  selector: 'app-patterns-card',
  standalone: true,
  imports: [BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" [attr.aria-labelledby]="headingId()">
      <h2 [id]="headingId()">Patterns to learn from</h2>
      <p class="note">{{ intro() }} Facts to think about, not investment advice.</p>
      @for (pattern of patterns(); track pattern.title) {
        <details>
          <summary>
            <span class="text">
              <strong>{{ pattern.title }}</strong>
              <span>{{ pattern.finding }}</span>
            </span>
            @switch (pattern.tone) {
              @case ('watch') {
                <app-badge tone="warning">Worth a look</app-badge>
              }
              @case ('fine') {
                <app-badge tone="positive">Fine</app-badge>
              }
              @default {
                <app-badge>Nothing yet</app-badge>
              }
            }
            <span class="chevron" aria-hidden="true">›</span>
          </summary>
          @if (pattern.rows.length) {
            <ul>
              @for (row of pattern.rows; track row.key) {
                <li>
                  <span class="text">
                    <span>{{ row.name }}</span>
                    <small>{{ row.detail }}</small>
                  </span>
                  <span class="value" [class]="gain(row.sign)">{{ row.value }}</span>
                </li>
              }
            </ul>
          }
          <p class="note">{{ pattern.note }}</p>
        </details>
      }
    </section>
  `,
  styleUrl: './patterns-card.component.scss',
})
export class PatternsCardComponent {
  readonly headingId = input.required<string>();
  readonly intro = input.required<string>();
  readonly patterns = input.required<readonly Pattern[]>();
  readonly gain = gainClass;
}
