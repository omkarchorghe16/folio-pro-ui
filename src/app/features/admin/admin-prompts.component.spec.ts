import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PromptDetail } from '../../core/admin/prompt.models';
import { AdminPromptsComponent } from './admin-prompts.component';

const PROMPT: PromptDetail = {
  key: 'etf-analysis', title: 'ETF analysis prompt', description: 'ETF page: a single ETF.', saved: false,
  updatedAt: null, content: 'Analyse {{symbol}}', fileStatus: 'IN_SYNC', fileName: 'etf-analysis-prompt.txt',
  placeholders: ['{{symbol}}'], groqCharacterLimit: 2500,
};

describe('AdminPromptsComponent', () => {
  function open() {
    TestBed.configureTestingModule({
      imports: [AdminPromptsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AdminPromptsComponent);
    const http = TestBed.inject(HttpTestingController);
    const page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/prompts').flush([PROMPT]);
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('button[aria-label="Edit ETF analysis prompt"]')!.click();
    fixture.detectChanges();
    http.expectOne('/api/prompts/etf-analysis').flush(PROMPT);
    fixture.detectChanges();
    return { fixture, http, page, textarea: () => page.querySelector('textarea')! };
  }

  it('opens the existing prompt in a popup and saves the edited text', () => {
    const { fixture, http, page, textarea } = open();
    expect(textarea().value).toBe('Analyse {{symbol}}');
    expect(page.querySelector('.prompt-card h3')!.textContent).toBe('ETF analysis prompt');
    expect(page.querySelector('.prompt-card')!.textContent).not.toContain(PROMPT.description);

    textarea().value = 'Study {{symbol}}';
    textarea().dispatchEvent(new Event('input'));
    page.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));

    const save = http.expectOne('/api/prompts/etf-analysis');
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toEqual({ content: 'Study {{symbol}}' });
    save.flush({ ...PROMPT, saved: true, content: 'Study {{symbol}}', updatedAt: '2026-12-13T10:00:00' });
    http.expectOne('/api/prompts').flush([PROMPT]);
    fixture.detectChanges();

    expect(page.textContent).toContain('Saved to the database and the prompt file.');
    expect(page.textContent).toContain('Delete saved prompt');
    http.verify();
  });

  it('keeps the edited text and reports a failed save', () => {
    const { fixture, http, page, textarea } = open();
    textarea().value = 'Unsaved';
    textarea().dispatchEvent(new Event('input'));
    page.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    http.expectOne('/api/prompts/etf-analysis').flush(null, { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    expect(textarea().value).toBe('Unsaved');
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('could not be saved');
  });
});
