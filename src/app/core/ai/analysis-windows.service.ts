import { Injectable, signal } from '@angular/core';
import { CryptoSubject } from '../crypto/crypto.models';
import { EtfMarket, EtfSubject } from '../etf/etf.models';
import { IpoListing } from '../ipo/ipo.models';
import { MfSubjectKind } from '../mutual-funds/mutual-fund.models';
import { ResearchIndustry, ResearchMarket, ResearchSector } from '../sectors/sector-research.models';
import { StockSubject } from '../watchlists/stock-analysis.models';

/** What one minimized analysis is about: enough to show it again on any page. */
export type AnalysisTarget =
  | { kind: 'stock'; subject: StockSubject }
  | { kind: 'etf'; subject: EtfSubject }
  | { kind: 'etf-type'; market: EtfMarket; name: string; symbols: string[] }
  | { kind: 'sector'; market: ResearchMarket; sector: ResearchSector; industry: ResearchIndustry | null }
  | { kind: 'crypto'; subject: CryptoSubject }
  | { kind: 'mutual-fund'; subjectKind: MfSubjectKind; key: string; name: string }
  | { kind: 'ipo'; listing: IpoListing };

export type AnalysisWindow = AnalysisTarget & {
  /** One window per analysis. */
  id: string;
  title: string;
  /** The small line above the title. */
  about: string;
};

/**
 * The analyses the person minimized. They stay alive on every page (the analysis dock renders them), so each keeps checking
 * until the AI has finished. The writing itself runs in folio-market-feed-svc whether a window is open or not. Kept in memory
 * only: a reload or a sign out empties the list, and the saved analysis is still on its page.
 */
@Injectable({ providedIn: 'root' })
export class AnalysisWindows {
  readonly windows = signal<readonly AnalysisWindow[]>([]);
  /** The window shown in a popup now; null when all are minimized. */
  readonly openId = signal<string | null>(null);

  minimize(window: AnalysisWindow): void {
    this.openId.set(null);
    this.windows.update((list) => (list.some((each) => each.id === window.id) ? list : [...list, window]));
  }

  restore(id: string): void {
    this.openId.set(id);
  }

  hide(): void {
    this.openId.set(null);
  }

  close(id: string): void {
    this.windows.update((list) => list.filter((each) => each.id !== id));
    if (this.openId() === id) {
      this.openId.set(null);
    }
  }

  clear(): void {
    this.windows.set([]);
    this.openId.set(null);
  }
}
