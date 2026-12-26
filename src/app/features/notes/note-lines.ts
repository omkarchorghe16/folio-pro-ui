import { Note, NoteDraft, NoteKind } from '../../core/notes/notes.service';

/** One line of a note, which is one small to-do. */
export interface Line {
  id: number;
  text: string;
  done: boolean;
}

/** A ticked line is kept with this in front of it, so a note stays plain text. */
const TICKED = '[x] ';
/** The most characters the service keeps in one note. */
export const MAX_BODY = 20000;
/** The most characters the service keeps as a title. */
export const MAX_TITLE = 200;

/** A note is done when everything written in it is ticked. */
export function draftOf({ kind, title, lines }: { kind: NoteKind; title: string; lines: readonly Line[] }): NoteDraft {
  const written = lines.filter((line) => line.text.trim());
  return {
    kind,
    title,
    body: lines.map((line) => (line.done ? TICKED + line.text : line.text)).join('\n'),
    done: written.length > 0 && written.every((line) => line.done),
  };
}

/** The text and tick of each line of a stored note. */
export function linesOf(note: Note): Omit<Line, 'id'>[] {
  return note.body.split('\n').map((each) => {
    const ticked = each.startsWith(TICKED);
    return { text: ticked ? each.slice(TICKED.length) : each, done: ticked || (note.done && !!each.trim()) };
  });
}

/** What the copy button copies: the title, then the lines as they are kept. */
export function copyTextOf(draft: NoteDraft): string {
  return [draft.title, draft.body].filter((part) => part.trim()).join('\n');
}
