import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectorAnalysisContent } from '../../core/models/sector-research.models';
import { SPEECH_RATE_KEY, SectorAudioComponent } from './sector-audio.component';
import { MAX_CHUNK_LENGTH, toChunks, toNarration } from './sector-narration';

const content: SectorAnalysisContent = {
  summary: 'Banks lend money', businessModel: null, keyMetrics: [],
  marketSize: { unit: 'USD bn', points: [{ year: 2025, value: 987, forecast: false }] },
  segments: [{ name: 'Chart only segment', sharePercent: 40 }], industries: [],
  valueChain: [{ stage: 'Diagram only stage', description: null, players: [] }],
  companies: [{ name: 'Sample Bank', symbol: 'SMP', role: null }], growthDrivers: [], risks: [],
  swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] }, developments: [], competition: null,
  outlook: null,
};

describe('sector narration', () => {
  it('reads text and tables but not charts or diagrams', () => {
    const text = toNarration('Banking', content).join(' ');

    expect(text).toContain('Overview. Banks lend money.');
    expect(text).toContain('Sample Bank. Ticker SMP.');
    expect(text).not.toContain('Chart only segment');
    expect(text).not.toContain('Diagram only stage');
    expect(text).not.toContain('987');
    expect(text).not.toContain('Growth drivers');
  });

  it('cuts long text into short pieces without losing words', () => {
    const long = `${'word '.repeat(60).trim()}. ${'next '.repeat(60).trim()}.`;

    const chunks = toChunks(long);

    expect(chunks.every((chunk) => chunk.length <= MAX_CHUNK_LENGTH)).toBe(true);
    expect(chunks.join(' ')).toBe(long);
  });
});

class FakeUtterance {
  lang = '';
  rate = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

describe('SectorAudioComponent', () => {
  let fixture: ComponentFixture<SectorAudioComponent>;
  let spoken: FakeUtterance[];
  const synthesis = { speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)), cancel: vi.fn() };

  beforeEach(() => {
    spoken = [];
    synthesis.speak.mockClear();
    synthesis.cancel.mockClear();
    localStorage.removeItem(SPEECH_RATE_KEY);
    vi.stubGlobal('speechSynthesis', synthesis);
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    fixture = TestBed.createComponent(SectorAudioComponent);
    fixture.componentRef.setInput('market', 'INDIA');
    fixture.componentRef.setInput('sectorName', 'Banking');
    fixture.componentRef.setInput('content', content);
    fixture.detectChanges();
  });

  afterEach(() => {
    // Destroyed while the fake voice is still there.
    fixture.destroy();
    vi.unstubAllGlobals();
  });

  function click(label: string): void {
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    buttons.find((button) => button.textContent?.includes(label))!.click();
    fixture.detectChanges();
  }

  it('reads one piece after another', () => {
    click('Listen');
    spoken[0].onend!();

    expect(spoken.map((utterance) => utterance.lang)).toEqual(['en-IN', 'en-IN']);
    expect(spoken[1].text).toBe('Overview.');
  });

  it('resumes with the piece it was paused in and ignores the stopped one', () => {
    click('Listen');
    spoken[0].onend!();
    click('Pause');
    spoken[1].onend!();

    click('Resume');

    expect(spoken).toHaveLength(3);
    expect(spoken[2].text).toBe('Overview.');
  });

  it('starts again from the beginning after Stop', () => {
    click('Listen');
    spoken[0].onend!();
    click('Stop');

    click('Listen');

    expect(spoken[2].text).toBe(spoken[0].text);
  });

  function chooseRate(rate: string): void {
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('select');
    select.value = rate;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('repeats the current piece at a newly chosen speed and remembers it', () => {
    click('Listen');
    spoken[0].onend!();

    chooseRate('1.5');

    expect(spoken[2].text).toBe(spoken[1].text);
    expect(spoken.map((utterance) => utterance.rate)).toEqual([1, 1, 1.5]);
    expect(localStorage.getItem(SPEECH_RATE_KEY)).toBe('1.5');
  });

  it('only keeps the speed until Listen is pressed', () => {
    chooseRate('1.25');
    expect(spoken).toHaveLength(0);

    click('Listen');

    expect(spoken[0].rate).toBe(1.25);
  });

  it('stops the voice when the analysis is closed', () => {
    click('Listen');
    synthesis.cancel.mockClear();

    fixture.destroy();

    expect(synthesis.cancel).toHaveBeenCalled();
  });
});
