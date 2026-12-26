import { TestBed } from '@angular/core/testing';
import { DictationListener, DictationService, RESTART_WAIT_MS, SILENCE_LIMIT_MS } from './dictation.service';

class FakeRecognition {
  static last: FakeRecognition;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();
  constructor() {
    FakeRecognition.last = this;
  }
  say(transcript: string, isFinal: boolean) {
    this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal })] });
  }
}

describe('DictationService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function listen() {
    const heard: [string, boolean][] = [];
    const ended = vi.fn();
    const listener: DictationListener = { words: (text, final) => heard.push([text, final]), ended };
    const dictation = TestBed.inject(DictationService).start(listener);
    return { dictation, heard, ended, browser: FakeRecognition.last };
  }

  it('passes on the words while they are spoken and when they are final', () => {
    const { dictation, heard, ended, browser } = listen();

    browser.say('buy', false);
    browser.say('Buy milk', true);
    dictation.stop();

    expect(heard).toEqual([
      ['buy', false],
      ['Buy milk', true],
    ]);
    expect(ended).toHaveBeenCalledExactlyOnceWith('');
  });

  it('listens again when the browser ends by itself, keeping the unfinished words', () => {
    const { heard, ended, browser } = listen();

    browser.say('call the', false);
    browser.onend!();
    vi.advanceTimersByTime(RESTART_WAIT_MS);

    expect(heard.at(-1)).toEqual(['call the', true]);
    expect(browser.start).toHaveBeenCalledTimes(2);
    expect(ended).not.toHaveBeenCalled();
  });

  it('ends when stopped between two rounds', () => {
    const { dictation, ended, browser } = listen();

    browser.onend!();
    dictation.stop();
    vi.advanceTimersByTime(RESTART_WAIT_MS);

    expect(ended).toHaveBeenCalledExactlyOnceWith('');
    expect(browser.start).toHaveBeenCalledTimes(1);
  });

  it('switches the microphone off after a long silence', () => {
    const { ended, browser } = listen();

    vi.advanceTimersByTime(SILENCE_LIMIT_MS);
    browser.onend!();

    expect(ended).toHaveBeenCalledExactlyOnceWith('');
  });

  it('says why it cannot listen', () => {
    const { ended, browser } = listen();

    browser.onerror!({ error: 'not-allowed' });
    browser.onend!();

    expect(ended.mock.calls[0][0]).toContain('The microphone is blocked.');
    expect(browser.start).toHaveBeenCalledTimes(1);
  });

  it('is silent after a cancel', () => {
    const { dictation, heard, ended, browser } = listen();

    dictation.cancel();
    browser.say('late', true);

    expect(browser.abort).toHaveBeenCalled();
    expect(heard).toEqual([]);
    expect(ended).not.toHaveBeenCalled();
  });
});
