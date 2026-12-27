import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { PromptDetail, PromptSummary } from '../../core/admin/prompt.models';
import { PromptService } from '../../core/admin/prompt.service';
import { PromptDialogComponent } from './prompt-dialog.component';

const SUMMARY: PromptSummary = { key: 'etf-analysis', title: 'ETF analysis', description: 'Used for ETFs', saved: true, updatedAt: null };

function detail(extra: Partial<PromptDetail> = {}): PromptDetail {
  return {
    ...SUMMARY,
    content: 'Analyse {{subject}}',
    placeholders: ['{{subject}}', '{{date}}'],
    groqCharacterLimit: 2500,
    ...extra,
  };
}

describe('PromptDialogComponent', () => {
  const getPrompt = vi.fn();
  const savePrompt = vi.fn();
  const deletePrompt = vi.fn();
  let fixture: ComponentFixture<PromptDialogComponent>;
  let component: PromptDialogComponent;
  let page: HTMLElement;
  let closed: number;
  let changed: number;

  function render(loaded = of(detail())): void {
    getPrompt.mockReturnValue(loaded);
    TestBed.configureTestingModule({
      imports: [PromptDialogComponent],
      providers: [{ provide: PromptService, useValue: { getPrompt, savePrompt, deletePrompt } }],
    });
    fixture = TestBed.createComponent(PromptDialogComponent);
    fixture.componentRef.setInput('summary', SUMMARY);
    component = fixture.componentInstance;
    closed = 0;
    changed = 0;
    component.closed.subscribe(() => closed++);
    component.changed.subscribe(() => changed++);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const type = (text: string): void => {
    const area = page.querySelector<HTMLTextAreaElement>('#prompt-content')!;
    area.value = text;
    area.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const press = (label: string): void => {
    [...page.querySelectorAll('button')].find((button) => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    getPrompt.mockReset();
    savePrompt.mockReset();
    deletePrompt.mockReset();
    HTMLDialogElement.prototype.showModal = vi.fn();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows a loading note, then the prompt, that the database holds it, and the placeholders', () => {
    render(NEVER as never);
    expect(page.textContent).toContain('Loading the prompt');
    fixture.destroy();
    TestBed.resetTestingModule();
    render();
    expect(page.querySelector('#prompt-content')).not.toBeNull();
    expect(page.querySelector<HTMLTextAreaElement>('#prompt-content')!.value).toBe('Analyse {{subject}}');
    expect(page.textContent).toContain('one reference');
    expect(page.textContent).toContain('{{subject}} {{date}}');
  });

  const pressCopy = async (): Promise<void> => {
    page.querySelector<HTMLButtonElement>('[aria-label="Copy the prompt"]')!.click();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
  };

  it('copies the whole text in the box and says so until it is edited', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render();
    type('My edited text');
    await pressCopy();
    expect(writeText).toHaveBeenCalledWith('My edited text');
    expect(page.querySelector('.prompt-head')?.textContent).toContain('Copied');
    type('More text');
    expect(page.querySelector('.prompt-head')?.textContent).not.toContain('Copied');
    expect(savePrompt).not.toHaveBeenCalled();
  });

  it.each([{}, { clipboard: { writeText: () => Promise.reject(new Error('denied')) } }])(
    'says when the prompt could not be copied',
    async (browser) => {
      vi.stubGlobal('navigator', browser);
      render();
      await pressCopy();
      expect(page.querySelector('[role="alert"]')?.textContent).toContain('Could not copy');
    },
  );

  it('says the prompt is not saved yet, and hides Delete', () => {
    render(of(detail({ saved: false })));
    expect(page.textContent).toContain('Not saved yet');
    expect(page.textContent).toContain('built-in default');
    expect(page.textContent).not.toContain('Delete saved prompt');
  });

  it('warns when the text is longer than Groq takes', () => {
    render(of(detail({ groqCharacterLimit: 5 })));
    expect(page.textContent).toContain('Groq gets only the fixed rules');
  });

  it('shows how to fix a prompt that could not be loaded', () => {
    render(throwError(() => new Error('down')));
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('port 8082');
  });

  it('saves the edited text and then closes and reports the change', () => {
    savePrompt.mockReturnValue(of(detail()));
    render();
    type('New text');
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(savePrompt).toHaveBeenCalledWith('etf-analysis', 'New text');
    expect(changed).toBe(1);
    expect(closed).toBe(1);
  });

  it('does not save an empty prompt', () => {
    render();
    type('   ');
    const save = [...page.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Save')!;
    expect(save.disabled).toBe(false);
    save.click();
    fixture.detectChanges();
    expect(savePrompt).not.toHaveBeenCalled();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('prompt cannot be empty');
  });

  it('keeps the dialog open and says so when saving fails', () => {
    savePrompt.mockReturnValue(throwError(() => new Error('x')));
    render();
    type('New text');
    component.save(new Event('submit'));
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('could not be saved');
    expect(closed).toBe(0);
    expect(component.busy()).toBe(false);
  });

  it('deletes the saved prompt after confirmation and shows the default text', () => {
    deletePrompt.mockReturnValue(of(detail({ saved: false, content: 'File text' })));
    render();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    press('Delete saved prompt');
    expect(deletePrompt).toHaveBeenCalledWith('etf-analysis');
    expect(page.querySelector<HTMLTextAreaElement>('#prompt-content')!.value).toBe('File text');
    expect(page.querySelector('p[role="status"]')?.textContent).toContain('Deleted');
    expect(changed).toBe(1);
    expect(closed).toBe(0);
  });

  it('does not delete when the person declines, and reports a failed delete', () => {
    render();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    press('Delete saved prompt');
    expect(deletePrompt).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    deletePrompt.mockReturnValue(throwError(() => new Error('x')));
    press('Delete saved prompt');
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('could not be deleted');
  });

  it('closes at once when nothing was edited, and asks first when something was', () => {
    render();
    press('Close');
    expect(closed).toBe(1);
    type('Changed');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    press('Close');
    expect(confirm).toHaveBeenCalled();
    expect(closed).toBe(1);
    confirm.mockReturnValue(true);
    press('Close');
    expect(closed).toBe(2);
  });
});
