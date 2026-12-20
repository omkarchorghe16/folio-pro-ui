import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, switchMap, timer } from 'rxjs';
import {
  AiProviderChoice,
  NewResearchSector,
  ResearchIndustry,
  ResearchMarket,
  ResearchSector,
  SectorAnalyses,
} from './sector-research.models';

export const ANALYSIS_POLL_MILLISECONDS = 1_500;
/** Stop checking after about 20 minutes: three Gemini requests and Groq, with 2 minute timeouts and waiting. */
export const ANALYSIS_POLL_LIMIT = 800;

const SECTORS_URL = '/api/research/sectors';

/** Sector lists and AI sector analyses, saved by folio-market-feed-svc (through the dev proxy or nginx). */
@Injectable({ providedIn: 'root' })
export class SectorResearchService {
  private readonly http = inject(HttpClient);

  listSectors(market: ResearchMarket): Observable<ResearchSector[]> {
    return this.http.get<ResearchSector[]>(SECTORS_URL, { params: new HttpParams().set('market', market) });
  }

  createSector(sector: NewResearchSector): Observable<ResearchSector> {
    return this.http.post<ResearchSector>(SECTORS_URL, sector);
  }

  /** Admin only: removes the sector, its industries and all their saved analyses, for every user. */
  deleteSector(sectorId: number, market: ResearchMarket): Observable<void> {
    return this.http.delete<void>(`${SECTORS_URL}/${sectorId}`, { params: new HttpParams().set('market', market) });
  }

  listIndustries(sectorId: number, market: ResearchMarket): Observable<ResearchIndustry[]> {
    return this.http.get<ResearchIndustry[]>(industriesUrl(sectorId), { params: new HttpParams().set('market', market) });
  }

  createIndustry(sectorId: number, industry: NewResearchSector): Observable<ResearchIndustry> {
    return this.http.post<ResearchIndustry>(industriesUrl(sectorId), industry);
  }

  /** Saved analyses of the sector, or of one of its industries; never calls an AI provider. */
  getAnalyses(sectorId: number, market: ResearchMarket, industryId: number | null = null): Observable<SectorAnalyses> {
    return this.http.get<SectorAnalyses>(analysesUrl(sectorId, industryId), { params: new HttpParams().set('market', market) });
  }

  /** Uses the provider's quota. The answer arrives while the analysis is still being written. */
  requestAnalysis(
    sectorId: number,
    market: ResearchMarket,
    choice: AiProviderChoice,
    industryId: number | null = null,
  ): Observable<SectorAnalyses> {
    const params = new HttpParams().set('market', market).set('provider', choice);
    return this.http.post<SectorAnalyses>(analysesUrl(sectorId, industryId), null, { params });
  }

  /** Emits the given state, then the newer ones until no provider is writing. */
  watchPending(state: SectorAnalyses): Observable<SectorAnalyses> {
    const check$ = timer(ANALYSIS_POLL_MILLISECONDS).pipe(
      switchMap(() => this.getAnalyses(state.sectorId, state.market, state.industryId ?? null)),
    );
    return check$.pipe(expand((next, index) => (next.pending.length && index < ANALYSIS_POLL_LIMIT ? check$ : EMPTY)));
  }
}

/** The service's own explanation (ProblemDetail) for a refused request, else the fallback. */
export function researchErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0 || error.status === 504) {
    return `${fallback} The market data service (port 8082) is not reachable.`;
  }
  const body = error.error as { detail?: unknown; errors?: Record<string, string> } | null;
  const detail = Object.values(body?.errors ?? {})[0] ?? body?.detail;
  return typeof detail === 'string' && detail ? `${fallback} ${detail}` : fallback;
}

function industriesUrl(sectorId: number): string {
  return `${SECTORS_URL}/${sectorId}/industries`;
}

function analysesUrl(sectorId: number, industryId: number | null): string {
  const subject = industryId === null ? `${SECTORS_URL}/${sectorId}` : `${industriesUrl(sectorId)}/${industryId}`;
  return `${subject}/analyses`;
}
