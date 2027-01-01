import { ChangeDetectionStrategy, Component, ElementRef, Signal, computed, effect, inject, input, viewChild } from '@angular/core';
import { AnalysisWindow, AnalysisWindows } from '../../core/ai/analysis-windows.service';
import { MinimizeButtonComponent } from '../../shared/components/minimize-button/minimize-button.component';
import { ResearchLinksComponent } from '../../shared/components/research-links/research-links.component';
import { CryptoAnalysisComponent } from '../crypto/crypto-analysis.component';
import { EtfAnalysisComponent } from '../etf/etf-analysis.component';
import { EtfResearchLinksComponent } from '../etf/etf-research-links.component';
import { EtfTypeAnalysisComponent } from '../etf/etf-type-analysis.component';
import { IpoAnalysisComponent } from '../ipo/ipo-analysis.component';
import { FundResearchLinksComponent } from '../mutual-funds/fund-research-links.component';
import { MfAnalysisComponent } from '../mutual-funds/mf-analysis.component';
import { SectorDetailComponent } from '../sectors/sector-detail.component';
import { StockAnalysisComponent } from '../watchlists/stock-analysis/stock-analysis.component';
import { BackdropClickDirective } from '../../shared/directives/backdrop-click.directive';

/** What every analysis component tells about itself. */
interface Progress {
  state: Signal<unknown>;
  shown: Signal<unknown>;
  busy: Signal<boolean>;
  error: Signal<string>;
}

/**
 * One minimized analysis: its tab in the dock and its popup. The popup stays in the page while hidden, so the analysis inside
 * goes on checking for the answer and the tab can say when it is ready.
 */
@Component({
  selector: 'app-analysis-window',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BackdropClickDirective,
    CryptoAnalysisComponent,
    EtfAnalysisComponent,
    EtfResearchLinksComponent,
    EtfTypeAnalysisComponent,
    FundResearchLinksComponent,
    IpoAnalysisComponent,
    MfAnalysisComponent,
    MinimizeButtonComponent,
    ResearchLinksComponent,
    SectorDetailComponent,
    StockAnalysisComponent,
  ],
  templateUrl: './analysis-window.component.html',
  styleUrl: './analysis-window.component.scss',
})
export class AnalysisWindowComponent {
  readonly window = input.required<AnalysisWindow>();

  protected readonly windows = inject(AnalysisWindows);
  protected readonly isOpen = computed(() => this.windows.openId() === this.window().id);
  private readonly analysis = viewChild<Progress>('analysis');
  private readonly popup = viewChild<ElementRef<HTMLElement>>('popup');

  protected readonly status = computed(() => {
    const analysis = this.analysis();
    if (!analysis) {
      return 'Loading…';
    }
    if (analysis.error()) {
      return 'Needs a look';
    }
    if (analysis.busy()) {
      return 'Writing…';
    }
    if (!analysis.state()) {
      return 'Loading…';
    }
    return analysis.shown() ? 'Ready' : 'Not written';
  });

  constructor() {
    // The popup takes the keyboard each time it is brought back.
    effect(() => {
      if (this.isOpen()) {
        const popup = this.popup()?.nativeElement;
        queueMicrotask(() => popup?.focus());
      }
    });
  }
}
