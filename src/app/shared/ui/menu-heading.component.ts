import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SideMenu } from '../state/side-menu';

/** A heading of the menu on the left with its count; a click closes or opens what is below it. Styles: _sectors.scss. */
@Component({
  selector: 'app-menu-heading',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="list-heading menu-heading"
      [attr.aria-expanded]="menu().isSectionOpen(title())"
      (click)="menu().toggleSection(title())"
    >
      {{ menu().isSectionOpen(title()) ? '▾' : '▸' }} {{ title() }} ({{ count() }})
    </button>
  `,
})
export class MenuHeadingComponent {
  readonly menu = input.required<SideMenu>();
  readonly title = input.required<string>();
  readonly count = input.required<number>();
}
