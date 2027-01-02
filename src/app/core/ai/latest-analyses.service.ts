import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AiProvider, ResearchMarket } from '../sectors/sector-research.models';

export type AnalysisArea = 'ETFS' | 'CRYPTO' | 'IPOS' | 'SECTORS';

/** A saved AI analysis in short, with what is needed to open it. */
export interface LatestAnalysis {
  kind: 'ETF_TYPE' | 'ETF' | 'COIN' | 'GROUP' | 'IPO' | 'SECTOR' | 'INDUSTRY';
  /** ETF and COIN: the ticker. ETF_TYPE and GROUP: the name. IPO: the id in the IPO list. SECTOR and INDUSTRY: the id. */
  key: string;
  name?: string;
  /** INDUSTRY only. */
  sectorId?: number;
  sectorName?: string;
  provider: AiProvider;
  generatedAt: string;
  attractiveness?: string;
  riskLevel?: string;
  summary?: string;
}

/** The newest saved analyses of a page, from folio-market-feed-svc; never calls an AI provider. */
@Injectable({ providedIn: 'root' })
export class LatestAnalysesService {
  private readonly http = inject(HttpClient);

  listLatest(area: AnalysisArea, market: ResearchMarket, limit: number): Observable<LatestAnalysis[]> {
    return this.http.get<LatestAnalysis[]>('/api/analyses/latest', { params: new HttpParams({ fromObject: { area, market, limit } }) });
  }
}
