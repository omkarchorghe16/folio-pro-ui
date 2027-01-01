import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CollapsedSections } from '../state/collapsed-sections';

/** The title of a section as a button that closes and opens it. Put it in the heading, and ask `isOpen()` around the rest. */
@Component({
  selector: 'app-collapse-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [attr.aria-expanded]="isOpen()" [title]="isOpen() ? 'Minimize' : 'Show'" (click)="sections.toggle(name())">
      <span class="chevron" [class.open]="isOpen()" aria-hidden="true">›</span><span><ng-content /></span>
    </button>
  `,
  styles: `
    button {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: inherit;
      font: inherit;
      letter-spacing: inherit;
      text-align: left;
      cursor: pointer;
    }
    button:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: 4px;
    }
    .chevron {
      color: var(--color-text-muted);
    }
    .chevron.open {
      transform: rotate(90deg);
    }
  `,
})
export class CollapseButtonComponent {
  /** Remembers the section; one name for one section of the page. */
  readonly name = input.required<string>();
  protected readonly sections = inject(CollapsedSections);

  isOpen(): boolean {
    return this.sections.isOpen(this.name());
  }
}
