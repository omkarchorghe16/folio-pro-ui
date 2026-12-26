import { Note, NoteDraft } from '../../core/notes/notes.service';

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

/** A note is done when everything written in it is ticked. */
export function draftOf(lines: readonly Line[]): NoteDraft {
  const written = lines.filter((line) => line.text.trim());
  return {
    title: '',
    body: lines.map((line) => (line.done ? TICKED + line.text : line.text)).join('\n'),
    done: written.length > 0 && written.every((line) => line.done),
  };
}

/** The text and tick of each line of a stored note. A title becomes the first line. */
export function linesOf(note: Note): Omit<Line, 'id'>[] {
  return [note.title, note.body]
    .filter(Boolean)
    .join('\n')
    .split('\n')
    .map((each) => {
      const ticked = each.startsWith(TICKED);
      return { text: ticked ? each.slice(TICKED.length) : each, done: ticked || (note.done && !!each.trim()) };
    });
}
