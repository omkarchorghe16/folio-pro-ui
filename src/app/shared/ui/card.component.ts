import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A bordered panel with an optional heading. The padding and corners are the same everywhere; put the content inside. */
@Component({
  selector: 'app-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card app-card" [attr.aria-label]="heading() || null">
      @if (heading()) {
        <h3>{{ heading() }}</h3>
      }
      <ng-content />
    </section>
  `,
  styles: `
    .app-card {
      padding: var(--space-4) var(--space-5);
    }
    h3 {
      margin: 0 0 var(--space-3);
      font-size: var(--text-lg);
    }
  `,
})
export class CardComponent {
  readonly heading = input('');
}
