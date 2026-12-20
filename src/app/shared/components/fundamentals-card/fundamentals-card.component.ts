import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FundamentalsContent } from '../../../core/sectors/sector-research.models';

const RATING_LABELS: Record<string, string> = { STRONG: 'Strong', AVERAGE: 'Average', WEAK: 'Weak' };

/** The numbers of an AI analysis in rated groups, with the model's overall reading. Figures are estimates. */
@Component({
  selector: 'app-fundamentals-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let data = fundamentals();
    @if (data && (data.groups.length || data.assessment)) {
      <section class="card research-card fundamentals">
        <h4>{{ title() }}</h4>
        @if (data.asOf) {
          <p class="as-of">Figures as of {{ data.asOf }}. Estimates: check them against the source.</p>
        }
        @for (group of data.groups; track group.name) {
          <div class="group">
            <div class="group-head">
              <strong>{{ group.name }}</strong>
              @if (ratingLabel(group.rating); as label) {
                <span class="rating" [class]="'rating ' + group.rating.toLowerCase()">{{ label }}</span>
              }
            </div>
            <dl class="ipo-facts">
              @for (item of group.metrics; track item.label) {
                <div>
                  <dt>{{ item.label }}</dt>
                  <dd>
                    {{ item.value }}
                    @if (item.note) {
                      <small class="tile-note"> · {{ item.note }}</small>
                    }
                  </dd>
                </div>
              }
            </dl>
          </div>
        }
        @if (data.assessment) {
          <p class="assessment">{{ data.assessment }}</p>
        }
      </section>
    }
  `,
  styles: [
    `
      .as-of {
        margin: 0 0 8px;
        color: var(--color-text-muted);
        font-size: 12px;
      }
      .group {
        padding: 10px 0;
        border-top: 1px solid var(--color-border);
      }
      .group-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }
      .rating {
        padding: 2px 9px;
        border: 1px solid currentColor;
        border-radius: var(--radius-pill);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }
      .rating.strong {
        color: var(--color-positive);
      }
      .rating.average {
        color: var(--color-accent);
      }
      .rating.weak {
        color: var(--color-negative);
      }
      .assessment {
        margin: 10px 0 0;
        padding-top: 10px;
        border-top: 1px solid var(--color-border);
      }
    `,
  ],
})
export class FundamentalsCardComponent {
  readonly fundamentals = input<FundamentalsContent | null | undefined>(null);
  readonly title = input('Fundamentals');

  protected ratingLabel(rating: string): string {
    return RATING_LABELS[rating] ?? '';
  }
}
