import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface Choice<T> {
  value: T;
  label: string;
}

/**
 * The one look for picking one of two to five short choices (this or that): the chosen side is filled, and a click on another
 * one switches over. US and India use `app-market-toggle`, which is this control with the two countries filled in.
 */
@Component({
  selector: 'app-choice-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track" role="group" [attr.aria-label]="label()">
      @for (option of options(); track option.value) {
        <button type="button" [attr.aria-pressed]="option.value === value()" [disabled]="disabled()" (click)="chosen.emit(option.value)">
          {{ option.label }}
        </button>
      }
    </div>
  `,
  styleUrl: './choice-toggle.component.scss',
})
export class ChoiceToggleComponent<T extends string | number> {
  readonly options = input.required<readonly Choice<T>[]>();
  readonly value = input.required<T>();
  /** What is chosen, for a screen reader: "Country", "Theme". */
  readonly label = input.required<string>();
  readonly disabled = input(false);
  readonly chosen = output<T>();
}
