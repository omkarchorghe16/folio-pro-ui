import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PromptDetail, PromptSummary } from '../models/prompt.models';

/** Reads and edits the AI analysis prompts of folio-market-feed-svc. */
@Injectable({ providedIn: 'root' })
export class PromptService {
  private readonly http = inject(HttpClient);

  getPrompts(): Observable<PromptSummary[]> {
    return this.http.get<PromptSummary[]>('/api/prompts');
  }

  getPrompt(key: string): Observable<PromptDetail> {
    return this.http.get<PromptDetail>(promptUrl(key));
  }

  /** Creates or replaces the saved prompt, in the database and in its text file. */
  savePrompt(key: string, content: string): Observable<PromptDetail> {
    return this.http.put<PromptDetail>(promptUrl(key), { content });
  }

  /** Deletes the saved prompt; the answer holds the text then in use. */
  deletePrompt(key: string): Observable<PromptDetail> {
    return this.http.delete<PromptDetail>(promptUrl(key));
  }
}

function promptUrl(key: string): string {
  return `/api/prompts/${encodeURIComponent(key)}`;
}
