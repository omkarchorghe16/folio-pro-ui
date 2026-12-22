import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { ResearchMarket } from '../../core/sectors/sector-research.models';
import { ReadingHighlight } from './reading-highlight';
import { ReadingChunk, collectReading } from './sector-reading';

type Playback = 'idle' | 'playing' | 'paused';

export const SPEECH_RATES: readonly number[] = [1, 1.25, 1.5];
/** The chosen speed is kept in the browser for the next analysis. */
export const SPEECH_RATE_KEY = 'folio.sector-audio-rate';

/**
 * Reads the report on screen aloud with the browser's own voice and highlights the place being read. Pausing stops the
 * voice and resuming repeats the current piece, because the browser's pause does not work with every voice. The parent
 * creates one per analysis shown; leaving it stops the voice.
 */
@Component({
  selector: 'app-sector-audio',
  standalone: true,
  imports: [ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isSupported) {
      <div role="group" aria-label="Listen to the analysis">
        @if (playback() === 'playing') {
          <button type="button" class="research-button" (click)="pause()">⏸ Pause</button>
        } @else {
          <button type="button" class="research-button" (click)="play()">
            {{ playback() === 'paused' ? '▶ Resume' : '🔊 Listen' }}
          </button>
        }
        <select aria-label="Reading speed" (change)="changeRate($event)">
          @for (option of rates; track option) {
            <option [value]="option" [selected]="option === rate()">{{ option }}×</option>
          }
        </select>
        @if (playback() !== 'idle') {
          <button type="button" class="research-button" (click)="stop()">⏹ Stop</button>
          <span class="audio-progress">{{ progress() }}%</span>
        }
      </div>
      @if (error()) {
        <app-error-banner [message]="error()" />
      }
    } @else {
      <span class="research-note">This browser cannot read text aloud.</span>
    }
  `,
  styles: [
    `
      div {
        display: flex;
        align-items: center;
        gap: 7px;
      }
      select {
        min-height: 34px;
        padding: 0 6px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface-raised);
        color: var(--color-text);
        font-size: 0.76rem;
      }
      .audio-progress {
        min-width: 34px;
        color: var(--color-text-muted);
        font-size: 0.7rem;
      }
      p,
      span.research-note {
        margin: 0;
      }
    `,
  ],
})
export class SectorAudioComponent {
  readonly market = input.required<ResearchMarket>();
  readonly sectorName = input.required<string>();
  /** The element that holds the report; its text is what gets read. */
  readonly report = input<Element | undefined>();

  readonly isSupported = typeof globalThis.speechSynthesis !== 'undefined' && typeof globalThis.SpeechSynthesisUtterance !== 'undefined';
  readonly playback = signal<Playback>('idle');
  readonly error = signal('');
  readonly rates = SPEECH_RATES;
  readonly rate = signal(readSavedRate());
  /** Taken from the page when reading starts from the beginning. */
  private readonly chunks = signal<ReadingChunk[]>([]);
  private readonly position = signal(0);
  readonly progress = computed(() => Math.round((this.position() / Math.max(this.chunks().length, 1)) * 100));
  private readonly highlight = new ReadingHighlight();

  /**
   * The piece being spoken; events of any other are ignored. Holding it also stops a browser from dropping it and never
   * reporting its end.
   */
  private current: SpeechSynthesisUtterance | null = null;

  constructor() {
    if (this.isSupported) {
      // The voice outlives the page in some browsers, so leaving or reloading stops it.
      const silence = () => globalThis.speechSynthesis.cancel();
      globalThis.addEventListener('pagehide', silence);
      inject(DestroyRef).onDestroy(() => {
        globalThis.removeEventListener('pagehide', silence);
        this.highlight.clear();
        if (this.playback() !== 'idle') {
          this.silence();
        }
      });
    }
  }

  /** Starts at the beginning, or where it was paused. */
  play(): void {
    const report = this.report();
    if (!report) {
      return;
    }
    if (this.playback() === 'idle') {
      this.chunks.set(collectReading(this.sectorName(), report));
    }
    this.error.set('');
    this.silence();
    this.playback.set('playing');
    this.speakFrom(this.position());
  }

  pause(): void {
    this.silence();
    this.playback.set('paused');
  }

  stop(): void {
    this.silence();
    this.finish();
  }

  /** While playing, the current piece starts again at the new speed. */
  changeRate(event: Event): void {
    this.rate.set(Number((event.target as HTMLSelectElement).value));
    saveRate(this.rate());
    if (this.playback() === 'playing') {
      this.play();
    }
  }

  private speakFrom(position: number): void {
    const chunk = this.chunks()[position];
    if (chunk === undefined) {
      this.finish();
      return;
    }
    this.position.set(position);
    this.highlight.showChunk(chunk);
    const utterance = new SpeechSynthesisUtterance(chunk.text);
    utterance.lang = this.market() === 'INDIA' ? 'en-IN' : 'en-US';
    utterance.rate = this.rate();
    // Not every voice reports its words; the sentence stays highlighted then.
    utterance.onboundary = (event) => {
      if (this.current === utterance && event.name !== 'sentence') {
        this.highlight.showWord(chunk, event.charIndex, event.charLength);
      }
    };
    utterance.onend = () => {
      if (this.current === utterance) {
        this.speakFrom(position + 1);
      }
    };
    utterance.onerror = () => {
      if (this.current === utterance) {
        this.finish();
        this.error.set('The analysis could not be read aloud.');
      }
    };
    this.current = utterance;
    globalThis.speechSynthesis.speak(utterance);
  }

  private silence(): void {
    this.current = null;
    globalThis.speechSynthesis.cancel();
  }

  private finish(): void {
    this.highlight.clear();
    this.position.set(0);
    this.playback.set('idle');
  }
}

/** Normal speed when nothing usable is saved or the browser blocks its storage. */
function readSavedRate(): number {
  try {
    const saved = Number(globalThis.localStorage?.getItem(SPEECH_RATE_KEY));
    return SPEECH_RATES.includes(saved) ? saved : 1;
  } catch {
    return 1;
  }
}

function saveRate(rate: number): void {
  try {
    globalThis.localStorage?.setItem(SPEECH_RATE_KEY, String(rate));
  } catch {
    // The speed then lasts until this analysis is closed.
  }
}
