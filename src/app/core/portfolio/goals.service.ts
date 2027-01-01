import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { currentUserId } from '../auth/current-user';
import { WatchlistMarket } from './wealth.models';

/** A stock or ETF by symbol, or a mutual fund (India) by scheme code. */
export interface GoalLink {
  kind: 'HOLDING' | 'FUND';
  reference: string;
}

export interface GoalRequest {
  country: WatchlistMarket;
  name: string;
  /** In the currency of the country. */
  targetAmount: number;
  /** ISO day. */
  targetDate: string;
  /** What counts for the goal; each holding counts for one goal only. */
  links: GoalLink[];
}

export interface Goal extends GoalRequest {
  id: number;
}

/** What the person saves for (folio-portfolio-api). */
@Injectable({ providedIn: 'root' })
export class GoalsService {
  private readonly http = inject(HttpClient);

  /** Both countries, soonest first. */
  listGoals(): Observable<Goal[]> {
    return this.http.get<Goal[]>(this.url());
  }

  createGoal(request: GoalRequest): Observable<Goal> {
    return this.http.post<Goal>(this.url(), request);
  }

  updateGoal(id: number, request: GoalRequest): Observable<Goal> {
    return this.http.put<Goal>(`${this.url()}/${id}`, request);
  }

  /** The holdings stay. */
  deleteGoal(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url()}/${id}`);
  }

  private url(): string {
    return `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/goals`;
  }
}
