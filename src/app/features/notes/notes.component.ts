import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { NoteDraft, NotesService } from '../../core/notes/notes.service';
import { DeleteButtonComponent } from '../../shared/components/delete-button/delete-button.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { Line, MAX_BODY, draftOf, linesOf } from './note-lines';

/** A pause in typing this long saves the note; leaving the field saves at once. */
export const SAVE_PAUSE_MS = 1000;
/** This many squares are always there to write in; "Add note" gives more. */
const SQUARES = 6;

interface NoteCard {
  /** Stays the same when a new note gets its id. */
  key: number;
  id: number | null;
  lines: Line[];
  /** What the service last confirmed, to know whether there is anything to save. */
  saved: NoteDraft;
  state: 'idle' | 'saving' | 'saved' | 'failed' | 'too-long';
}

function isChanged(card: NoteCard): boolean {
  const draft = draftOf(card.lines);
  return draft.body !== card.saved.body || draft.done !== card.saved.done;
}

/** The person's own notes and to-dos, saved as they are written. */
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly changes = inject(ChangeDetectorRef);

  protected readonly notes = signal<NoteCard[] | null>(null);
  protected readonly loadError = signal(false);
  protected readonly deleteError = signal('');
  protected readonly toDelete = signal<number | null>(null);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly deleted = new Set<number>();
  private nextKey = 0;
  private nextLine = 0;

  constructor() {
    this.load();
    // Leaving the page saves what a pause or a blur has not yet.
    inject(DestroyRef).onDestroy(() => [...this.timers.keys()].forEach((key) => this.save(key)));
  }

  protected load(): void {
    this.loadError.set(false);
    this.notes.set(null);
    this.notesService.listNotes().subscribe({
      // The service lists the newest first; oldest first keeps a note in the square it was written in.
      next: (notes) => this.notes.set(this.filled([...notes].reverse().map((note) => this.card(note.id, linesOf(note))))),
      error: () => this.loadError.set(true),
    });
  }

  protected isSaved(note: NoteCard): boolean {
    return note.id !== null && !isChanged(note);
  }

  protected add(): void {
    const card = this.blank();
    this.notes.update((list) => [...(list ?? []), card]);
    this.focus(card.lines[0].id, 0);
  }

  /** A line break, typed or pasted, starts a new line with its own checkbox. */
  protected edit(key: number, lineId: number, event: Event): void {
    const card = this.find(key);
    const at = card?.lines.findIndex((line) => line.id === lineId) ?? -1;
    if (!card || at < 0) {
      return;
    }
    const box = event.target as HTMLTextAreaElement;
    const [first, ...rest] = box.value.split('\n');
    const added = rest.map((text) => this.line(text));
    const lines = [...card.lines.slice(0, at), { ...card.lines[at], text: first }, ...added, ...card.lines.slice(at + 1)];
    this.change(key, lines);
    if (added.length) {
      const before = box.value.slice(0, box.selectionStart).split('\n');
      box.value = first;
      this.focus(lines[at + before.length - 1].id, before[before.length - 1].length);
    }
    this.timers.set(
      key,
      setTimeout(() => this.save(key), SAVE_PAUSE_MS),
    );
  }

  /** Backspace in an empty line removes it and goes to the end of the one above. */
  protected removeEmpty(key: number, lineId: number, event: Event): void {
    const card = this.find(key);
    const at = card?.lines.findIndex((line) => line.id === lineId) ?? -1;
    if (!card || at < 0 || card.lines[at].text || card.lines.length === 1) {
      return;
    }
    event.preventDefault();
    const lines = card.lines.filter((line) => line.id !== lineId);
    const above = lines[Math.max(0, at - 1)];
    this.change(key, lines);
    this.focus(above.id, above.text.length);
    this.save(key);
  }

  /** A click on the empty part of a square writes in its last line. */
  protected focusEnd(event: Event, key: number): void {
    const last = this.find(key)?.lines.at(-1);
    if (last && event.target === event.currentTarget) {
      event.preventDefault();
      this.focus(last.id, last.text.length);
    }
  }

  protected toggle(key: number, lineId: number): void {
    const card = this.find(key);
    if (card) {
      this.change(
        key,
        card.lines.map((line) => (line.id === lineId ? { ...line, done: !line.done } : line)),
      );
      this.save(key);
    }
  }

  /** One request at a time per note; what changes meanwhile is sent when it returns. */
  protected save(key: number): void {
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    const card = this.find(key);
    if (!card || card.state === 'saving' || !isChanged(card)) {
      return;
    }
    const draft = draftOf(card.lines);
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
    if (this.find(key)?.lines.some((line) => line.text.trim())) {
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
    this.deleteError.set('');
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
        this.deleteError.set('Could not delete the note.');
        this.load();
      },
    });
  }

  private card(id: number | null, stored: Omit<Line, 'id'>[]): NoteCard {
    const lines = stored.map((line) => this.line(line.text, line.done));
    return { key: this.nextKey++, id, lines, saved: draftOf(lines), state: 'idle' };
  }

  private blank(): NoteCard {
    return this.card(null, [{ text: '', done: false }]);
  }

  private line(text: string, done = false): Line {
    return { id: this.nextLine++, text, done };
  }

  private change(key: number, lines: Line[]): void {
    this.patch(key, { lines, state: this.find(key)?.state === 'saving' ? 'saving' : 'idle' });
    clearTimeout(this.timers.get(key));
  }

  /** Draws the lines first, so that what is typed next lands in the right one. */
  private focus(lineId: number, caret: number): void {
    this.changes.detectChanges();
    const box = this.host.nativeElement.querySelector<HTMLTextAreaElement>(`textarea[data-line="${lineId}"]`);
    box?.focus();
    box?.setSelectionRange(caret, caret);
  }

  private filled(list: NoteCard[]): NoteCard[] {
    return [...list, ...Array.from({ length: Math.max(0, SQUARES - list.length) }, () => this.blank())];
  }

  private find(key: number): NoteCard | undefined {
    return this.notes()?.find((card) => card.key === key);
  }

  private patch(key: number, changes: Partial<NoteCard>): void {
    this.notes.update((list) => (list ?? []).map((card) => (card.key === key ? { ...card, ...changes } : card)));
  }
}
