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
    fileStatus: 'DIFFERENT',
    fileName: 'etf-analysis-prompt.txt',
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
  afterEach(() => vi.restoreAllMocks());

  it('shows a loading note, then the prompt, its file status and placeholders', () => {
    render(NEVER as never);
    expect(page.textContent).toContain('Loading the prompt');
    fixture.destroy();
    TestBed.resetTestingModule();
    render();
    expect(page.querySelector('#prompt-content')).not.toBeNull();
    expect(page.querySelector<HTMLTextAreaElement>('#prompt-content')!.value).toBe('Analyse {{subject}}');
    expect(page.textContent).toContain('differs');
    expect(page.textContent).toContain('{{subject}} {{date}}');
  });

  it('says the prompt is not saved yet, and hides Delete', () => {
    render(of(detail({ saved: false, fileStatus: 'UNAVAILABLE' })));
    expect(page.textContent).toContain('Not saved yet');
    expect(page.textContent).toContain('No prompt file can be written');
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

  it('deletes the saved prompt after confirmation and shows the file text', () => {
    deletePrompt.mockReturnValue(of(detail({ saved: false, content: 'File text' })));
    render();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    press('Delete saved prompt');
    expect(deletePrompt).toHaveBeenCalledWith('etf-analysis');
    expect(page.querySelector<HTMLTextAreaElement>('#prompt-content')!.value).toBe('File text');
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Deleted');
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
