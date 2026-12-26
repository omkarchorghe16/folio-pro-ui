import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AnalysisWindows } from '../../core/ai/analysis-windows.service';
import { AnalysisWindowComponent } from './analysis-window.component';

/** The minimized analyses, as tabs at the bottom of whatever page is open. Loaded when the first one is minimized. */
@Component({
  selector: 'app-analysis-dock',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnalysisWindowComponent],
  template: `
    <section class="dock" aria-label="Minimized AI analyses">
      @for (window of windows.windows(); track window.id) {
        <app-analysis-window [window]="window" />
      }
    </section>
  `,
  styles: `
    .dock {
      position: fixed;
      bottom: 12px;
      left: 12px;
      z-index: 30;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      max-width: calc(100vw - 90px);
      pointer-events: none;
    }
  `,
})
export class AnalysisDockComponent {
  protected readonly windows = inject(AnalysisWindows);
}
