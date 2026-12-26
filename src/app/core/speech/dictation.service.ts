import { Injectable } from '@angular/core';

/** The part of the browser's speech recognition used here; TypeScript has no types for it. */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

export interface DictationListener {
  /** The words of the phrase being spoken so far. They can still change until `final`; then a new phrase starts. */
  words(text: string, final: boolean): void;
  /** Called once when it no longer listens; `problem` is empty after a normal stop. */
  ended(problem: string): void;
}

export interface Dictation {
  /** Stops listening; what was said last still arrives. */
  stop(): void;
  /** Stops at once; the listener hears nothing more. */
  cancel(): void;
}

/** The microphone does not stay on when nobody has spoken for this long. */
export const SILENCE_LIMIT_MS = 60_000;
/** A short wait before listening again, so a browser that keeps ending cannot spin. */
export const RESTART_WAIT_MS = 250;

const MIC_BLOCKED = 'The microphone is blocked. Allow it for this site in the browser, then record again.';
const PROBLEMS: Record<string, string> = {
  'not-allowed': MIC_BLOCKED,
  'service-not-allowed': MIC_BLOCKED,
  'audio-capture': 'No microphone was found.',
  network: "The browser's speech service cannot be reached. Check the internet connection, then record again.",
  'language-not-supported': 'The browser cannot write down speech in its own language.',
};

/** Speech to text by the browser itself (Chrome, Edge, Safari). The app never receives or stores the sound. */
@Injectable({ providedIn: 'root' })
export class DictationService {
  private readonly recognition = ((scope) => scope['SpeechRecognition'] ?? scope['webkitSpeechRecognition'])(
    globalThis as unknown as Record<string, (new () => Recognition) | undefined>,
  );
  readonly isSupported = !!this.recognition;

  start(listener: DictationListener): Dictation {
    if (!this.recognition) {
      throw new Error('Speech recognition is not available');
    }
    const recognition = new this.recognition();
    let isWanted = true;
    let problem = '';
    let unfinished = '';
    let lastHeard = Date.now();
    let restart: ReturnType<typeof setTimeout> | undefined;

    const begin = () => {
      restart = undefined;
      try {
        recognition.start();
      } catch {
        finish('Could not start recording. Try again.');
      }
    };
    const finish = (reason: string) => {
      detach();
      listener.ended(reason);
    };
    const detach = () => {
      clearTimeout(restart);
      recognition.onresult = recognition.onerror = recognition.onend = null;
    };

    recognition.lang = navigator.language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      lastHeard = Date.now();
      unfinished = '';
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (result.isFinal) {
          listener.words(result[0].transcript, true);
        } else {
          unfinished += result[0].transcript;
        }
      }
      if (unfinished) {
        listener.words(unfinished, false);
      }
    };
    recognition.onerror = (event) => {
      // Silence and an interruption are not problems: it listens again.
      problem = PROBLEMS[event.error] ?? '';
    };
    recognition.onend = () => {
      if (unfinished) {
        listener.words(unfinished, true);
        unfinished = '';
      }
      // Browsers stop by themselves after a pause or a minute; go on until the person stops.
      if (isWanted && !problem && Date.now() - lastHeard < SILENCE_LIMIT_MS) {
        restart = setTimeout(begin, RESTART_WAIT_MS);
      } else {
        finish(problem);
      }
    };
    begin();

    return {
      stop: () => {
        isWanted = false;
        if (restart === undefined) {
          recognition.stop();
        } else {
          // Between two rounds it is not listening, so no end would follow.
          finish('');
        }
      },
      cancel: () => {
        detach();
        recognition.abort();
      },
    };
  }
}
