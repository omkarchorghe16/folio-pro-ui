import { environment } from '../../../environments/environment';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NotesService } from './notes.service';

const URL = `${environment.apiBaseUrl}/api/v1/notes`;

describe('NotesService', () => {
  it('lists, adds, changes and deletes without naming a user', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(NotesService);
    const http = TestBed.inject(HttpTestingController);
    const draft = { kind: 'NOTE' as const, title: '', body: 'Milk', done: false };

    service.listNotes().subscribe();
    service.createNote(draft).subscribe();
    service.updateNote(4, draft).subscribe();
    service.deleteNote(4).subscribe();

    const calls = http.match(() => true).map((call) => `${call.request.method} ${call.request.url}`);
    expect(calls).toEqual([`GET ${URL}`, `POST ${URL}`, `PUT ${URL}/4`, `DELETE ${URL}/4`]);
  });
});
