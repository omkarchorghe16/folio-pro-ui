import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BadgeComponent, BadgeTone } from '../../ui/badge.component';

/** One line of a card on a default page. */
export interface LandingRow {
  id: string;
  title: string;
  /** The figure on the right, such as a price. */
  value?: string;
  trend?: 'up' | 'down' | null;
  /** Smaller text below the title; two lines at most are shown. */
  note?: string;
  badges?: { text: string; tone: BadgeTone }[];
}

/** A card of a page's default view: a title and rows that open their item. The page decides what the rows are. */
@Component({
  selector: 'app-landing-card',
  standalone: true,
  imports: [BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card research-card" [attr.aria-label]="heading()">
      <h3>{{ heading() }}</h3>
      @if (hint()) {
        <p class="research-note">{{ hint() }}</p>
      }
      @if (error()) {
        <p class="research-error" role="alert">{{ error() }}</p>
      } @else {
        <ul>
          @for (row of rows(); track row.id) {
            <li>
              <button type="button" (click)="opened.emit(row.id)">
                <span class="line">
                  <span class="title">{{ row.title }}</span>
                  @if (row.value) {
                    <span class="value" [attr.data-trend]="row.trend">{{ row.value }}</span>
                  }
                </span>
                @if (row.badges?.length) {
                  <span class="badges">
                    @for (badge of row.badges; track badge.text) {
                      <app-badge [tone]="badge.tone">{{ badge.text }}</app-badge>
                    }
                  </span>
                }
                @if (row.note) {
                  <span class="note">{{ row.note }}</span>
                }
              </button>
            </li>
          } @empty {
            <li class="research-note">{{ loading() ? 'Loading…' : emptyText() }}</li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    section {
      height: 100%;
    }
    ul {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    button {
      display: grid;
      gap: var(--space-1);
      width: 100%;
      padding: var(--space-2) var(--space-3);
      border: 1px solid transparent;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-text);
      font: inherit;
      text-align: left;
    }
    button:hover {
      border-color: var(--color-border);
      background: var(--color-surface-raised);
    }
    .line {
      display: flex;
      justify-content: space-between;
      gap: var(--space-3);
      font-size: var(--text-sm);
    }
    .title {
      min-width: 0;
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .value {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .value[data-trend='up'] {
      color: var(--color-positive-text);
    }
    .value[data-trend='down'] {
      color: var(--color-danger-text);
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
    }
    .note {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      color: var(--color-text-muted);
      font-size: var(--text-xs);
      line-height: 1.45;
    }
  `,
})
export class LandingCardComponent {
  readonly heading = input.required<string>();
  /** A line below the heading, such as the day of the prices. */
  readonly hint = input('');
  readonly rows = input.required<readonly LandingRow[]>();
  readonly emptyText = input('Nothing here yet.');
  readonly loading = input(false);
  readonly error = input('');
  /** The id of the row that was pressed. */
  readonly opened = output<string>();
}
