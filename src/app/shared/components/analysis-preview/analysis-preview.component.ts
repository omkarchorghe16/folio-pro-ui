import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * A picture of what an AI analysis looks like (a price line, three ratings, a short summary), drawn in the theme colors.
 * It is an illustration, labelled as one, and carries no real company or number. Hidden from screen readers.
 */
@Component({
  selector: 'app-analysis-preview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="preview" aria-hidden="true">
      <div class="head"><span>AI analysis</span><span class="tag">Illustration</span></div>
      <svg viewBox="0 0 240 70" preserveAspectRatio="none" class="line">
        <defs>
          <linearGradient id="previewFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color="currentColor" stop-opacity=".28" />
            <stop offset="1" stop-color="currentColor" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 56 L24 50 L48 54 L72 38 L96 42 L120 28 L144 32 L168 18 L192 22 L216 10 L240 14 L240 70 L0 70 Z"
          fill="url(#previewFill)"
          stroke="none"
        />
        <path
          d="M0 56 L24 50 L48 54 L72 38 L96 42 L120 28 L144 32 L168 18 L192 22 L216 10 L240 14"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </svg>
      <dl>
        <div>
          <dt>Valuation</dt>
          <dd><i style="width: 62%"></i></dd>
        </div>
        <div>
          <dt>Business quality</dt>
          <dd><i style="width: 84%"></i></dd>
        </div>
        <div>
          <dt>Growth</dt>
          <dd><i style="width: 48%"></i></dd>
        </div>
      </dl>
      <p class="summary">Plain-words summary of the business, its risks and what to watch next.</p>
    </figure>
  `,
  styles: [
    `
      .preview {
        margin: 0;
        padding: 16px 18px;
        max-width: 380px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        background: var(--color-surface);
        color: var(--color-positive);
        box-shadow: var(--shadow-raised);
      }
      .head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
        color: var(--color-text);
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }
      .tag {
        padding: 2px 8px;
        border-radius: var(--radius-pill);
        border: 1px solid var(--color-border);
        color: var(--color-text-muted);
        font-size: 10px;
        letter-spacing: 0.04em;
      }
      .line {
        display: block;
        width: 100%;
        height: 70px;
      }
      dl {
        display: grid;
        gap: 9px;
        margin: 12px 0;
      }
      dl div {
        display: grid;
        grid-template-columns: 110px 1fr;
        align-items: center;
        gap: 10px;
      }
      dt {
        color: var(--color-text-muted);
        font-size: 12px;
      }
      dd {
        height: 6px;
        margin: 0;
        border-radius: 3px;
        background: var(--color-primary-a14);
        overflow: hidden;
      }
      dd i {
        display: block;
        height: 100%;
        border-radius: 3px;
        background: var(--color-primary);
      }
      .summary {
        margin: 0;
        color: var(--color-text-muted);
        font-size: 12px;
        line-height: 1.5;
      }
    `,
  ],
})
export class AnalysisPreviewComponent {}
