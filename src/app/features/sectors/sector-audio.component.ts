import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { ResearchMarket, SectorAnalysisContent } from '../../core/models/sector-research.models';
import { toNarration } from './sector-narration';

type Playback = 'idle' | 'playing' | 'paused';

/**
 * Reads an analysis aloud with the browser's own voice. Pausing stops the voice and resuming repeats the current piece,
 * because the browser's pause does not work with every voice. The parent creates one per analysis shown; leaving it
 * stops the voice.
 */
@Component({
  selector: 'app-sector-audio',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isSupported) {
      <div role="group" aria-label="Listen to the analysis">
        @if (playback() === 'playing') {
          <button type="button" class="research-button" (click)="pause()">⏸ Pause</button>
        } @else {
          <button type="button" class="research-button" (click)="play()">
            {{ playback() === 'paused' ? '▶ Resume' : '🔊 Listen' }}</button>
        }
        @if (playback() !== 'idle') {
          <button type="button" class="research-button" (click)="stop()">⏹ Stop</button>
          <span class="audio-progress">{{ progress() }}%</span>
        }
      </div>
      @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
    } @else {
      <span class="research-note">This browser cannot read text aloud.</span>
    }
  `,
  styles: [`
    div { display:flex; align-items:center; gap:7px; }
    .audio-progress { min-width:34px; color:var(--muted); font-size:.7rem; }
    p,span.research-note { margin:0; }
  `],
})
export class SectorAudioComponent {
  readonly market = input.required<ResearchMarket>();
  readonly sectorName = input.required<string>();
  readonly content = input.required<SectorAnalysisContent>();

  readonly isSupported = typeof globalThis.speechSynthesis !== 'undefined'
    && typeof globalThis.SpeechSynthesisUtterance !== 'undefined';
  readonly playback = signal<Playback>('idle');
  readonly error = signal('');
  private readonly chunks = computed(() => toNarration(this.sectorName(), this.content()));
  private readonly position = signal(0);
  readonly progress = computed(() => Math.round((this.position() / Math.max(this.chunks().length, 1)) * 100));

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
        if (this.playback() !== 'idle') {
          this.silence();
        }
      });
    }
  }

  /** Starts at the beginning, or where it was paused. */
  play(): void {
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

  private speakFrom(position: number): void {
    const text = this.chunks()[position];
    if (text === undefined) {
      this.finish();
      return;
    }
    this.position.set(position);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.market() === 'INDIA' ? 'en-IN' : 'en-US';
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
    this.position.set(0);
    this.playback.set('idle');
  }
}
