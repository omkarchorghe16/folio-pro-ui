import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BRAND } from '../../../core/site/site-info';

/** The reasons to use Folio Pro (`BRAND.points`), with an icon each. Used on the sign in page and on the About page. */
@Component({
  selector: 'app-brand-points',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="points">
      @for (point of points; track point.title) {
        <li>
          <span class="icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              @switch (point.icon) {
                @case ('ai') {
                  <path
                    d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Zm7 11 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"
                  />
                }
                @case ('fundamentals') {
                  <path d="M5 20v-9m7 9V4m7 16v-6M3 20h18" />
                }
                @case ('long-term') {
                  <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2" />
                }
                @case ('shield') {
                  <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z" />
                  <path d="m9 12 2 2 4-5" />
                }
              }
            </svg>
          </span>
          <span>
            <strong>{{ point.title }}</strong>
            <span class="text">{{ point.text }}</span>
          </span>
        </li>
      }
    </ul>
  `,
  styles: [
    `
      .points {
        display: grid;
        gap: 18px;
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 14px;
      }
      li {
        display: flex;
        align-items: flex-start;
        gap: 13px;
      }
      .icon {
        display: grid;
        place-items: center;
        flex: 0 0 34px;
        height: 34px;
        border-radius: var(--radius-md);
        color: var(--color-primary);
        background: var(--color-primary-a9);
        border: 1px solid var(--color-primary-a25);
      }
      svg {
        width: 19px;
        height: 19px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      strong {
        display: block;
        margin-bottom: 2px;
        color: var(--color-text);
        font-size: 14px;
      }
      .text {
        display: block;
        color: var(--color-text-muted);
        line-height: 1.5;
      }
    `,
  ],
})
export class BrandPointsComponent {
  protected readonly points = BRAND.points;
}
