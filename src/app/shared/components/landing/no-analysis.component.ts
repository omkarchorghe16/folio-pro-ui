import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** What an analysis page shows when nothing is saved for the picked item. What is inside the element follows the card. */
@Component({
  selector: 'app-no-analysis',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card research-card">
      <h3>No analysis yet for {{ name() }}</h3>
      <p class="research-note">
        No analysis is saved for this {{ subject() }} yet. Press Fetch AI to write one; it uses the AI service's quota.
      </p>
    </section>
    <ng-content />
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-4);
      margin-top: var(--space-4);
    }
  `,
})
export class NoAnalysisComponent {
  /** What was picked, such as "ETF type". */
  readonly subject = input.required<string>();
  /** Its name: most items have no analysis, and only the name tells one card from the next. */
  readonly name = input.required<string>();
}
