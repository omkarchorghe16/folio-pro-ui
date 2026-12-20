import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** What a list or page shows when there is nothing to show yet: a title, a hint and, optionally, an action (projected content). */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty" role="status">
      <strong>{{ title() }}</strong>
      @if (hint()) {
        <p>{{ hint() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: `
    .empty {
      display: grid;
      justify-items: center;
      gap: var(--space-2);
      padding: var(--space-6) var(--space-4);
      color: var(--color-text-muted);
      text-align: center;
      font-size: var(--text-sm);
    }
    strong {
      color: var(--color-text);
      font-size: var(--text-md);
    }
    p {
      margin: 0;
      max-width: 46ch;
    }
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly hint = input('');
}
