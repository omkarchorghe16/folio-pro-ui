import { environment } from '../../../environments/environment';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DictationListener, DictationService } from '../../core/speech/dictation.service';
import { NotesComponent, SAVE_PAUSE_MS } from './notes.component';

const URL = `${environment.apiBaseUrl}/api/v1/notes`;
const note = (id: number, body: string, kind = 'NOTE', title = '') => ({
  id,
  kind,
  title,
  body,
  done: false,
  createdAt: '',
  updatedAt: '',
});

describe('notes page', () => {
  let speaker: DictationListener;
  const dictation = { stop: vi.fn(() => speaker.ended('')), cancel: vi.fn() };
  const start = vi.fn((listener: DictationListener) => {
    speaker = listener;
    return dictation;
  });

  function open(notes: unknown[] | 'fails', isSupported = true) {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: DictationService, useValue: { isSupported, start } },
      ],
    });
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

  it('creates a note when its text is left, then sends what was typed during the save', () => {
    const { http, fixture, page } = open([]);
    expect(page.querySelectorAll('textarea').length).toBe(8);

    const box = write(page, 'Buy');
    box.dispatchEvent(new Event('blur'));
    const created = http.expectOne(URL);
    expect(created.request.method).toBe('POST');
    write(page, 'Buy on dips');
    box.dispatchEvent(new Event('blur'));
    created.flush(note(7, 'Buy'));

    const updated = http.expectOne(`${URL}/7`);
    expect(updated.request.body).toEqual({ kind: 'NOTE', title: '', body: 'Buy on dips', done: false });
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

  it('has one checkbox, before the title, that marks the whole note as completed and saves it', () => {
    const { http, fixture, page } = open([note(1, 'Records\nStreams', 'NOTE', 'Java')]);
    const card = page.querySelector('article')!;
    expect(card.querySelectorAll('input[type="checkbox"]').length).toBe(1);
    expect(boxes(page)[0]).toBe('Records\nStreams');
    const completed = card.querySelector<HTMLInputElement>('input[aria-label="Completed: note 1"]')!;
    expect(completed.nextElementSibling?.classList).toContain('title');

    completed.click();
    const saved = http.expectOne(`${URL}/1`);
    expect(saved.request.body).toEqual({ kind: 'NOTE', title: 'Java', body: 'Records\nStreams', done: true });
    saved.flush(note(1, 'Records\nStreams', 'NOTE', 'Java'));
    fixture.detectChanges();
    expect(card.querySelector('textarea')!.classList).toContain('done');

    completed.click();
    expect(http.expectOne(`${URL}/1`).request.body.done).toBe(false);
    fixture.destroy();
  });

  it('shows a completed note as completed, and has nothing to complete in an empty one', () => {
    const { page } = open([{ ...note(1, 'Old'), done: true }]);
    const box = (label: string) => page.querySelector<HTMLInputElement>(`input[aria-label="Completed: ${label}"]`)!;

    expect(box('note 1').checked).toBe(true);
    expect(box('note 2').checked).toBe(false);
    expect(box('note 2').disabled).toBe(true);
  });

  it('adds a square', () => {
    const { fixture, page } = open([]);

    byText(page, 'Add note').click();
    fixture.detectChanges();

    expect(page.querySelectorAll('article').length).toBe(9);
  });

  it('removes an empty square without asking', () => {
    const { http, fixture, page } = open([]);

    button(page, 'Delete note 1').click();
    fixture.detectChanges();

    expect(page.querySelectorAll('article').length).toBe(7);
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

    expect(page.textContent).toContain('Could not delete it.');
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

    expect(page.querySelectorAll('article').length).toBe(8);
  });

  const half = (page: HTMLElement, name: string) => page.querySelector<HTMLElement>(`section[aria-label="${name}"]`)!;

  it('keeps notes and to-do lists in their own half, each with a title', () => {
    const { http, fixture, page } = open([note(2, 'Call the bank', 'TODO', 'Today'), note(1, 'Milk', 'NOTE', 'Shop')]);
    expect(boxes(half(page, 'Notes'))[0]).toBe('Milk');
    expect(boxes(half(page, 'To-do lists'))[0]).toBe('Call the bank');

    const title = page.querySelector<HTMLInputElement>('input[aria-label="Title of to-do list 1"]')!;
    expect(title.value).toBe('Today');
    title.value = 'Tomorrow';
    title.dispatchEvent(new Event('input'));
    title.dispatchEvent(new Event('blur'));

    expect(http.expectOne(`${URL}/2`).request.body).toEqual({
      kind: 'TODO',
      title: 'Tomorrow',
      body: 'Call the bank',
      done: false,
    });
    fixture.destroy();
  });

  it('writes what is said at the end of a note as it is spoken, and saves it', () => {
    const { http, fixture, page } = open([note(1, 'Buy')]);

    button(page, 'Record note 1').click();
    speaker.words('milk and', false);
    expect(boxes(page)[0]).toBe('Buy milk and');
    http.expectNone(`${URL}/1`);
    speaker.words('milk and eggs', true);
    http.expectOne(`${URL}/1`).flush(note(1, 'Buy milk and eggs'));
    speaker.words(' today', true);
    expect(boxes(page)[0]).toBe('Buy milk and eggs today');
    expect(http.expectOne(`${URL}/1`).request.body.body).toBe('Buy milk and eggs today');

    button(page, 'Record note 1').click();
    fixture.detectChanges();
    expect(button(page, 'Record note 1').getAttribute('aria-pressed')).toBe('false');
    fixture.destroy();
  });

  it('writes every spoken phrase on its own line of a to-do list', () => {
    const { fixture, page } = open([note(1, 'Old', 'TODO')]);

    button(page, 'Record to-do list 1').click();
    speaker.words('call the bank', true);
    speaker.words('pay', false);
    speaker.words('pay rent', true);

    expect(boxes(half(page, 'To-do lists'))[0]).toBe('Old\ncall the bank\npay rent');
    fixture.destroy();
  });

  it('stops listening when the person types in that note, records another or leaves', () => {
    const { fixture, page } = open([note(1, 'A'), note(2, 'B')]);

    button(page, 'Record note 1').click();
    button(page, 'Record note 2').click();
    expect(dictation.cancel).toHaveBeenCalledTimes(1);
    write(page, 'typed', 1);
    expect(dictation.cancel).toHaveBeenCalledTimes(2);
    button(page, 'Record note 1').click();
    fixture.destroy();
    expect(dictation.cancel).toHaveBeenCalledTimes(3);
  });

  it('says why recording ended, and switches it off where the browser has no speech recognition', () => {
    const { fixture, page } = open([]);
    button(page, 'Record note 1').click();
    speaker.ended('The microphone is blocked.');
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('The microphone is blocked.');

    TestBed.resetTestingModule();
    const other = open([], false);
    expect(button(other.page, 'Record note 1').disabled).toBe(true);
    expect(other.page.textContent).toContain('This browser cannot write down speech.');
  });

  it('copies the title and the text', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { fixture, page } = open([note(1, 'Milk\nEggs', 'NOTE', 'Shop')]);

    expect(button(page, 'Copy note 2').disabled).toBe(true);
    button(page, 'Copy note 1').click();
    await Promise.resolve();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith('Shop\nMilk\nEggs');
    expect(status(page)).toContain('Copied');
    vi.unstubAllGlobals();
  });
});
