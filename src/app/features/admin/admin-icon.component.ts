import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** One line drawing per Admin card, on a 24 by 24 grid. Each value is the `d` of one path. */
const PATHS = {
  shield: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5a6.5 6.5 0 0 1 3.5 5.5',
  'sign-in': 'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4',
  logs: 'M6 3h9l4 4v14H6zM9 9h4M9 13h7M9 17h7',
  pulse: 'M3 12h4l3-7 4 14 3-7h4',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  chart: 'M4 4v16h16M8 16v-4M12 16V8M16 16v-6',
  spark: 'M11 4l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2zM19 3v4M17 5h4',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  phone: 'M7 2h10v20H7zM11 18.5h2',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  code: 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16',
  diagram: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  palette: 'M12 3a9 9 0 1 0 0 18c2 0 2-1.5 1.5-2.5-.8-1.700.3-3 2-3H18a3 3 0 0 0 3-3.5c-.5-5-4.5-9-9-9zM7.5 12h.01M10 7.5h.01M15 7.5h.01',
  compare: 'M4 4h6v16H4zM14 4h6v16h-6zM6 8h2M6 12h2M16 8h2M16 12h2',
  plug: 'M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5',
  news: 'M4 4h13v16H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  funds: 'M12 3v9h9A9 9 0 1 1 12 3zM16 3.5A9 9 0 0 1 20.5 8H16z',
  heart: 'M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 6-8.5 11-8.5 11z',
  eye: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
} as const;

export type AdminIconName = keyof typeof PATHS;

/** The picture of a card on the Admin page. It only helps to find a card again; the title says what the card is. */
@Component({
  selector: 'app-admin-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="path()" /></svg>`,
  styles: `
    :host {
      display: inline-grid;
      flex-shrink: 0;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--radius-md);
      background: var(--color-primary-a14);
      color: var(--color-link);
    }
    svg {
      width: 20px;
      height: 20px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class AdminIconComponent {
  readonly name = input.required<AdminIconName>();
  protected readonly path = computed(() => PATHS[this.name()]);
}
