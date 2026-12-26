import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Icon-only button that puts an analysis aside in the dock at the bottom of the page. */
@Component({
  selector: 'app-minimize-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="research-button icon-only"
      [disabled]="disabled()"
      title="Minimize: carry on elsewhere and come back"
      aria-label="Minimize AI analysis"
      (click)="pressed.emit()"
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M5 19h14" />
      </svg>
    </button>
  `,
  styles: `
    :host {
      display: inline-block;
      vertical-align: middle;
    }
  `,
})
export class MinimizeButtonComponent {
  readonly disabled = input(false);
  readonly pressed = output<void>();
}
