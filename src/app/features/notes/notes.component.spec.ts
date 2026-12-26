import { environment } from '../../../environments/environment';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotesComponent, SAVE_PAUSE_MS } from './notes.component';

const URL = `${environment.apiBaseUrl}/api/v1/notes`;
const note = (id: number, body: string) => ({ id, title: '', body, done: false, createdAt: '', updatedAt: '' });

describe('notes page', () => {
  function open(notes: unknown[] | 'fails') {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(NotesComponent);
    const call = http.expectOne(URL);
    if (notes === 'fails') {
      call.flush('', { status: 500, statusText: 'Server error' });
    } else {
      call.flush(notes);
    }
    fixture.detectChanges();
    return { http, fixture, page: fixture.nativeElement as HTMLElement };
  }

  function write(page: HTMLElement, text: string, line = 0): HTMLTextAreaElement {
    const box = page.querySelectorAll('textarea')[line];
    box.value = text;
    box.dispatchEvent(new Event('input'));
    return box;
  }

  const boxes = (page: HTMLElement) => [...page.querySelectorAll('textarea')].map((box) => box.value);
  const button = (page: HTMLElement, label: string) => page.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
  const byText = (page: HTMLElement, text: string) =>
    [...page.querySelectorAll('button')].find((each) => each.textContent?.trim() === text)!;
  const status = (page: HTMLElement) => page.querySelector('.status')?.textContent;

  it('creates a note when its line is left, then sends what was typed during the save', () => {
    const { http, fixture, page } = open([]);
    expect(page.querySelectorAll('textarea').length).toBe(6);

    const box = write(page, 'Buy');
    box.dispatchEvent(new Event('blur'));
    const created = http.expectOne(URL);
    expect(created.request.method).toBe('POST');
    write(page, 'Buy on dips');
    box.dispatchEvent(new Event('blur'));
    created.flush(note(7, 'Buy'));

    const updated = http.expectOne(`${URL}/7`);
    expect(updated.request.body).toEqual({ title: '', body: 'Buy on dips', done: false });
    updated.flush(note(7, 'Buy on dips'));
    fixture.detectChanges();
    expect(status(page)).toContain('Saved');
    fixture.destroy();
    http.verify();
  });

  it('saves after a pause in typing', () => {
    vi.useFakeTimers();
    const { http, fixture, page } = open([]);

    write(page, 'Milk');
    vi.advanceTimersByTime(SAVE_PAUSE_MS);

    expect(http.expectOne(URL).request.body.body).toBe('Milk');
    fixture.destroy();
    vi.useRealTimers();
  });

  it('saves what is still unsaved when the page is left', () => {
    const { http, fixture, page } = open([note(3, 'Old')]);

    write(page, 'New');
    fixture.destroy();

    expect(http.expectOne(`${URL}/3`).request.body.body).toBe('New');
  });

  it('gives every line its own checkbox and saves a tick at once', () => {
    const { http, fixture, page } = open([note(1, '[x] Records\nStreams')]);
    expect(boxes(page).slice(0, 2)).toEqual(['Records', 'Streams']);
    expect(status(page)).toContain('Saved');

    page.querySelector<HTMLInputElement>('input[aria-label="Done: note 1, line 2"]')!.click();

    expect(http.expectOne(`${URL}/1`).request.body).toEqual({ title: '', body: '[x] Records\n[x] Streams', done: true });
    fixture.destroy();
  });

  it('starts a new line at a line break and removes an empty one with Backspace', () => {
    const { http, fixture, page } = open([note(1, 'One')]);

    write(page, 'One\n');
    fixture.detectChanges();
    expect(boxes(page).slice(0, 2)).toEqual(['One', '']);

    page.querySelectorAll('textarea')[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
    fixture.detectChanges();

    expect(page.querySelector('input[aria-label="Done: note 1, line 2"]')).toBeNull();
    fixture.destroy();
    http.verify();
  });

  it('adds a square', () => {
    const { fixture, page } = open([]);

    byText(page, 'Add note').click();
    fixture.detectChanges();

    expect(page.querySelectorAll('article').length).toBe(7);
  });

  it('removes an empty square without asking', () => {
    const { http, fixture, page } = open([]);

    button(page, 'Delete note 1').click();
    fixture.detectChanges();

    expect(page.querySelectorAll('article').length).toBe(5);
    http.verify();
  });

  it('asks before deleting a written note, and loads again when the delete fails', () => {
    const { http, fixture, page } = open([note(9, 'Keep')]);

    button(page, 'Delete note 1').click();
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('.confirm-delete')!.click();
    http.expectOne(`${URL}/9`).flush('', { status: 500, statusText: 'Server error' });
    http.expectOne(URL).flush([note(9, 'Keep')]);
    fixture.detectChanges();

    expect(page.textContent).toContain('Could not delete the note.');
    expect(boxes(page)[0]).toBe('Keep');
  });

  it('says when a note was not saved and sends it again on request', () => {
    const { http, fixture, page } = open([note(2, 'A')]);

    write(page, 'AB').dispatchEvent(new Event('blur'));
    http.expectOne(`${URL}/2`).flush('', { status: 500, statusText: 'Server error' });
    fixture.detectChanges();
    expect(status(page)).toContain('Not saved.');

    byText(page, 'Try again').click();

    expect(http.expectOne(`${URL}/2`).request.body.body).toBe('AB');
    fixture.destroy();
  });

  it('does not send a note that is too long', () => {
    const { http, fixture, page } = open([note(2, 'A')]);

    write(page, 'a'.repeat(20001)).dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(status(page)).toContain('Too long to save');
    http.verify();
  });

  it('offers to try again when the notes cannot be loaded', () => {
    const { http, fixture, page } = open('fails');
    expect(page.textContent).toContain('Could not load your notes.');

    byText(page, 'Try again').click();
    http.expectOne(URL).flush([]);
    fixture.detectChanges();

    expect(page.querySelectorAll('article').length).toBe(6);
  });
});
