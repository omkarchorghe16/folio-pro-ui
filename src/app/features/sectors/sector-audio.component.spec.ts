import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SPEECH_RATE_KEY, SectorAudioComponent } from './sector-audio.component';
import { READING_CLASS, WORD_HIGHLIGHT } from './reading-highlight';

class FakeUtterance {
  lang = '';
  rate = 1;
  onend: (() => void) | null = null;
  onboundary: ((event: { name: string; charIndex: number; charLength?: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

describe('SectorAudioComponent', () => {
  let fixture: ComponentFixture<SectorAudioComponent>;
  let spoken: FakeUtterance[];
  let report: HTMLElement;
  const highlights = new Map<string, { ranges: Range[] }>();
  const synthesis = { speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)), cancel: vi.fn() };

  beforeEach(() => {
    spoken = [];
    synthesis.speak.mockClear();
    synthesis.cancel.mockClear();
    localStorage.removeItem(SPEECH_RATE_KEY);
    vi.stubGlobal('speechSynthesis', synthesis);
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    highlights.clear();
    vi.stubGlobal('CSS', { highlights });
    vi.stubGlobal(
      'Highlight',
      class {
        readonly ranges: Range[];
        constructor(...ranges: Range[]) {
          this.ranges = ranges;
        }
      },
    );
    report = document.createElement('div');
    report.innerHTML = '<h3>Overview</h3><p>Banks lend money</p>';
    document.body.append(report);
    fixture = TestBed.createComponent(SectorAudioComponent);
    fixture.componentRef.setInput('market', 'INDIA');
    fixture.componentRef.setInput('sectorName', 'Banking');
    fixture.componentRef.setInput('report', report);
    fixture.detectChanges();
  });

  afterEach(() => {
    // Destroyed while the fake voice is still there.
    fixture.destroy();
    report.remove();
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

  function highlightedWord(): string | undefined {
    return highlights
      .get(WORD_HIGHLIGHT)
      ?.ranges.map((range) => range.toString())
      .join('');
  }

  it('marks the paragraph being read and highlights each word the voice reports', () => {
    click('Listen');
    spoken[0].onend!();
    spoken[1].onend!();

    spoken[2].onboundary!({ name: 'word', charIndex: 6 });

    expect(report.querySelector('p')!.classList).toContain(READING_CLASS);
    expect(report.querySelector('h3')!.classList).not.toContain(READING_CLASS);
    expect(highlightedWord()).toBe('lend');
  });

  it('keeps the highlight while paused and removes it on Stop', () => {
    click('Listen');
    spoken[0].onend!();
    click('Pause');
    expect(report.querySelector('h3')!.classList).toContain(READING_CLASS);

    click('Stop');

    expect(report.querySelector(`.${READING_CLASS}`)).toBeNull();
    expect(highlights.size).toBe(0);
  });

  it('stops the voice when the analysis is closed', () => {
    click('Listen');
    synthesis.cancel.mockClear();

    fixture.destroy();

    expect(synthesis.cancel).toHaveBeenCalled();
  });
});
