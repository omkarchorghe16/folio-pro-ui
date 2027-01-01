import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NavigationStatus } from './navigation-status.service';

/** A moving line on top while a page opens, and a message when it could not be opened. */
@Component({
  selector: 'app-navigation-status',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (status.isOpening()) {
      <div class="line" role="progressbar" aria-label="Opening the page"></div>
    }
    @if (status.failedUrl(); as url) {
      <div class="message" role="alert">
        The page could not be opened. Check your connection and try again.
        <button type="button" class="secondary-button" (click)="status.load(url)">Try again</button>
      </div>
    }
  `,
  styles: [
    `
      .line {
        position: fixed;
        inset: 0 0 auto;
        z-index: 40;
        height: 3px;
        overflow: hidden;
        pointer-events: none;
      }
      .line::after {
        content: '';
        display: block;
        width: 40%;
        height: 100%;
        border-radius: var(--radius-pill);
        background: var(--color-primary);
        animation: pass 1s ease-in-out infinite;
      }
      .message {
        position: fixed;
        top: 62px;
        left: 50%;
        z-index: 40;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--space-3);
        width: max-content;
        max-width: calc(100vw - 32px);
        padding: var(--space-3) var(--space-4);
        border: 1px solid var(--color-negative);
        border-radius: var(--radius-md);
        background: var(--color-surface);
        box-shadow: var(--shadow-raised);
        color: var(--color-text);
        font-size: var(--text-sm);
        transform: translateX(-50%);
      }
      @keyframes pass {
        from {
          transform: translateX(-100%);
        }
        to {
          transform: translateX(250%);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .line::after {
          width: 100%;
          animation: none;
        }
      }
    `,
  ],
})
export class NavigationStatusComponent {
  protected readonly status = inject(NavigationStatus);
}
