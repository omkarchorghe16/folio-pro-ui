import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** The first row of the menu on the left: back to the default view of the page. */
@Component({
  selector: 'app-menu-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="research-button" [attr.aria-current]="current() ? 'true' : null" (click)="pressed.emit()">
      <span aria-hidden="true">⌂</span> Home
    </button>
  `,
  styles: `
    button {
      width: 100%;
    }
  `,
})
export class MenuHomeComponent {
  /** Whether the default view is shown now. */
  readonly current = input.required<boolean>();
  readonly pressed = output<void>();
}
