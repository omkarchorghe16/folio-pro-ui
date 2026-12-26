import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** The half of the Notes page something belongs to. */
export type NoteKind = 'NOTE' | 'TODO';

export interface NoteDraft {
  kind: NoteKind;
  title: string;
  body: string;
  done: boolean;
}

export interface Note extends NoteDraft {
  id: number;
  createdAt: string;
  updatedAt: string;
}

/** The signed-in person's own notes and to-do lists. folio-portfolio-api takes the owner from the access token, so no user ID is sent. */
@Injectable({ providedIn: 'root' })
export class NotesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiBaseUrl}/api/v1/notes`;

  listNotes(): Observable<Note[]> {
    return this.http.get<Note[]>(this.url);
  }

  createNote(note: NoteDraft): Observable<Note> {
    return this.http.post<Note>(this.url, note);
  }

  updateNote(id: number, note: NoteDraft): Observable<Note> {
    return this.http.put<Note>(`${this.url}/${id}`, note);
  }

  deleteNote(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
