import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { NoteDraft, NoteKind, NotesService } from '../../core/notes/notes.service';
import { Dictation, DictationService } from '../../core/speech/dictation.service';
import { DeleteButtonComponent } from '../../shared/components/delete-button/delete-button.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';

/** A pause in typing this long saves the note; leaving the field saves at once. */
export const SAVE_PAUSE_MS = 1000;
/** Each half always has this many squares to write in; its Add button gives more. */
const SQUARES = 4;
/** The most characters the service keeps in one note, and as its title. */
const MAX_BODY = 20000;
const MAX_TITLE = 200;

interface NoteCard {
  /** Stays the same when a new note gets its id. */
  key: number;
  id: number | null;
  kind: NoteKind;
  title: string;
  body: string;
  /** The checkbox before the title: all of it is completed. */
  done: boolean;
  /** What the service last confirmed, to know whether there is anything to save. */
  saved: NoteDraft;
  state: 'idle' | 'saving' | 'saved' | 'failed' | 'too-long';
}

/** Where the words being spoken go. */
interface Recording {
  key: number;
  /** What the text held before this phrase. */
  before: string;
}

function draftOf({ kind, title, body, done }: NoteDraft): NoteDraft {
  return { kind, title, body, done };
}

function isChanged(card: NoteCard): boolean {
  return card.title !== card.saved.title || card.body !== card.saved.body || card.done !== card.saved.done;
}

/** The person's own notes and to-do lists, side by side, typed or spoken and saved as they are written. */
@Component({
  selector: 'app-notes',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DeleteButtonComponent, DialogComponent, ErrorBannerComponent, ShellComponent],
  host: { '(window:beforeunload)': 'warnIfUnsaved($event)' },
  templateUrl: './notes.component.html',
  styleUrl: './notes.component.scss',
})
export class NotesComponent {
  private readonly notesService = inject(NotesService);
  private readonly dictation = inject(DictationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly changes = inject(ChangeDetectorRef);

  protected readonly notes = signal<NoteCard[] | null>(null);
  protected readonly loadError = signal(false);
  protected readonly actionError = signal('');
  /** The key of the note whose text was copied last. */
  protected readonly copied = signal<number | null>(null);
  protected readonly recording = signal<Recording | null>(null);
  protected readonly canRecord = this.dictation.isSupported;
  protected readonly maxTitle = MAX_TITLE;
  protected readonly halves: readonly { kind: NoteKind; heading: string; name: string; add: string; hint: string }[] = [
    { kind: 'NOTE', heading: 'Notes', name: 'note', add: 'Add note', hint: 'Type, paste or speak' },
    { kind: 'TODO', heading: 'To-do lists', name: 'to-do list', add: 'Add to-do list', hint: 'One thing to do per line' },
  ];
  protected readonly toDelete = signal<number | null>(null);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly deleted = new Set<number>();
  private listening: Dictation | null = null;
  private nextKey = 0;

  constructor() {
    this.load();
    // Leaving the page saves what a pause or a blur has not yet.
    inject(DestroyRef).onDestroy(() => {
      this.stopListening();
      [...this.timers.keys()].forEach((key) => this.save(key));
    });
  }

  protected load(): void {
    this.stopListening();
    this.loadError.set(false);
    this.notes.set(null);
    this.notesService.listNotes().subscribe({
      // The service lists the newest first; oldest first keeps a note in the square it was written in.
      next: (notes) => this.notes.set(this.filled([...notes].reverse().map((note) => this.card(note.id, note)))),
      error: () => this.loadError.set(true),
    });
  }

  protected isSaved(note: NoteCard): boolean {
    return note.id !== null && !isChanged(note);
  }

  protected cardsOf(list: NoteCard[], kind: NoteKind): NoteCard[] {
    return list.filter((card) => card.kind === kind);
  }

  protected add(kind: NoteKind): void {
    const card = this.blank(kind);
    this.notes.update((list) => [...(list ?? []), card]);
    this.focus(card.key);
  }

  protected editTitle(key: number, event: Event): void {
    this.patch(key, { title: (event.target as HTMLInputElement).value });
    this.touch(key);
    this.saveSoon(key);
  }

  /** Enter in the title goes on to the text. */
  protected leaveTitle(key: number, event: Event): void {
    event.preventDefault();
    this.focus(key);
  }

  /** Starts writing down what is said at the end of the note, or stops. One note at a time. */
  protected record(key: number): void {
    if (this.recording()?.key === key) {
      this.listening?.stop();
      return;
    }
    this.stopListening();
    const card = this.find(key);
    if (!card) {
      return;
    }
    this.actionError.set('');
    this.recording.set({ key, before: this.nextPhraseAfter(card.kind, card.body) });
    this.listening = this.dictation.start({
      words: (text, final) => this.hear(text.trim(), final),
      ended: (problem) => {
        this.listening = null;
        this.recording.set(null);
        this.actionError.set(problem);
      },
    });
  }

  protected copy(key: number): void {
    const card = this.find(key);
    if (!card) {
      return;
    }
    const failed = () => this.actionError.set('Could not copy the text.');
    if (!navigator.clipboard) {
      failed();
      return;
    }
    navigator.clipboard
      .writeText([card.title, card.body].filter((part) => part.trim()).join('\n'))
      .then(() => this.copied.set(key), failed);
  }

  protected isEmpty(card: NoteCard): boolean {
    return !card.title.trim() && !card.body.trim();
  }

  protected editBody(key: number, event: Event): void {
    this.stopListening(key);
    this.patch(key, { body: (event.target as HTMLTextAreaElement).value });
    this.touch(key);
    this.saveSoon(key);
  }

  /** Marks the whole note or list as completed, or open again, and saves that at once. */
  protected toggleDone(key: number): void {
    this.patch(key, { done: !this.find(key)?.done });
    this.touch(key);
    this.save(key);
  }

  /** One request at a time per note; what changes meanwhile is sent when it returns. */
  protected save(key: number): void {
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    const card = this.find(key);
    if (!card || card.state === 'saving' || !isChanged(card)) {
      return;
    }
    const draft = draftOf(card);
    if (draft.body.length > MAX_BODY) {
      this.patch(key, { state: 'too-long' });
      return;
    }
    this.patch(key, { state: 'saving' });
    const request = card.id === null ? this.notesService.createNote(draft) : this.notesService.updateNote(card.id, draft);
    request.subscribe({
      next: (note) => {
        if (this.deleted.has(key)) {
          this.remove(note.id);
          return;
        }
        this.patch(key, { id: note.id, saved: draft, state: 'saved' });
        this.save(key);
      },
      error: () => this.patch(key, { state: 'failed' }),
    });
  }

  /** An empty note goes without asking. */
  protected askDelete(key: number): void {
    const card = this.find(key);
    if (card && !this.isEmpty(card)) {
      this.toDelete.set(key);
    } else {
      this.discard(key);
    }
  }

  protected confirmDelete(): void {
    const key = this.toDelete();
    this.toDelete.set(null);
    if (key !== null) {
      this.discard(key);
    }
  }

  protected warnIfUnsaved(event: Event): void {
    if (this.notes()?.some((card) => isChanged(card))) {
      event.preventDefault();
    }
  }

  private discard(key: number): void {
    const card = this.find(key);
    if (!card) {
      return;
    }
    this.stopListening(key);
    this.actionError.set('');
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    this.notes.update((list) => (list ?? []).filter((each) => each.key !== key));
    if (card.state === 'saving') {
      // Deleted when the save returns, so a note still being created does not stay behind.
      this.deleted.add(key);
    } else if (card.id !== null) {
      this.remove(card.id);
    }
  }

  private remove(id: number): void {
    this.notesService.deleteNote(id).subscribe({
      error: () => {
        this.actionError.set('Could not delete it.');
        this.load();
      },
    });
  }

  /** Puts the words in place of what was heard of this phrase so far. */
  private hear(words: string, final: boolean): void {
    const recording = this.recording();
    const card = recording && this.find(recording.key);
    if (!card || !words) {
      return;
    }
    const { before } = recording;
    const body = before && !/\s$/.test(before) ? `${before} ${words}` : before + words;
    this.patch(card.key, { body });
    this.touch(card.key);
    this.recording.set({ key: card.key, before: final ? this.nextPhraseAfter(card.kind, body) : before });
    this.showEnd(card.key);
    if (final) {
      this.save(card.key);
    } else {
      this.saveSoon(card.key);
    }
  }

  /** Stops listening at once, for typing in that note, for another note or for leaving. */
  private stopListening(key = this.recording()?.key): void {
    if (this.listening && this.recording()?.key === key) {
      this.listening.cancel();
      this.listening = null;
      this.recording.set(null);
    }
  }

  /** In a to-do list every phrase starts a new line; a note goes on where it is. */
  private nextPhraseAfter(kind: NoteKind, body: string): string {
    return kind === 'TODO' && body.trim() && !body.endsWith('\n') ? `${body}\n` : body;
  }

  private card(id: number | null, stored: NoteDraft): NoteCard {
    const draft = draftOf(stored);
    return { key: this.nextKey++, id, ...draft, saved: draft, state: 'idle' };
  }

  private blank(kind: NoteKind): NoteCard {
    return this.card(null, { kind, title: '', body: '', done: false });
  }

  /** The note has something new to save. */
  private touch(key: number): void {
    this.patch(key, { state: this.find(key)?.state === 'saving' ? 'saving' : 'idle' });
    clearTimeout(this.timers.get(key));
    if (this.copied() === key) {
      this.copied.set(null);
    }
  }

  private saveSoon(key: number): void {
    this.timers.set(
      key,
      setTimeout(() => this.save(key), SAVE_PAUSE_MS),
    );
  }

  /** Keeps the words being spoken in view. */
  private showEnd(key: number): void {
    this.changes.detectChanges();
    const box = this.textOf(key);
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }

  /** Draws a new note first, so that there is something to write in. */
  private focus(key: number): void {
    this.changes.detectChanges();
    this.textOf(key)?.focus();
  }

  private textOf(key: number): HTMLTextAreaElement | null {
    return this.host.nativeElement.querySelector(`textarea[data-note="${key}"]`);
  }

  private filled(list: NoteCard[]): NoteCard[] {
    const missing = (kind: NoteKind) => Math.max(0, SQUARES - this.cardsOf(list, kind).length);
    return [...list, ...this.halves.flatMap(({ kind }) => Array.from({ length: missing(kind) }, () => this.blank(kind)))];
  }

  private find(key: number): NoteCard | undefined {
    return this.notes()?.find((card) => card.key === key);
  }

  private patch(key: number, changes: Partial<NoteCard>): void {
    this.notes.update((list) => (list ?? []).map((card) => (card.key === key ? { ...card, ...changes } : card)));
  }
}
