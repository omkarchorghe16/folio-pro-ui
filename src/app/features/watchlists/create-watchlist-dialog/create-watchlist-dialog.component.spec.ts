import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateWatchlistDialogComponent } from './create-watchlist-dialog.component';

describe('CreateWatchlistDialogComponent', () => {
  let fixture: ComponentFixture<CreateWatchlistDialogComponent>;
  let component: CreateWatchlistDialogComponent;
  let page: HTMLElement;
  let created: string[];
  let closed: number;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CreateWatchlistDialogComponent] });
    fixture = TestBed.createComponent(CreateWatchlistDialogComponent);
    component = fixture.componentInstance;
    component.market = 'US';
    component.existingNames = ['Long-term ideas'];
    created = [];
    closed = 0;
    component.create.subscribe((name) => created.push(name));
    component.closed.subscribe(() => closed++);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  const type = (value: string): void => {
    const input = page.querySelector<HTMLInputElement>('#new-watchlist-name')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const press = (label: string): void => {
    [...page.querySelectorAll('button')].find((button) => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };

  it('is labelled and names the market', () => {
    expect(page.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby')).toBe('create-watchlist-title');
    expect(page.textContent).toContain('US watchlists');
  });

  it('asks for a name when Save is pressed without one', () => {
    const save = [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Save watchlist'))!;
    expect(save.disabled).toBe(false);
    save.click();
    fixture.detectChanges();
    expect(created).toEqual([]);
    expect(page.querySelector('.modal-error')?.textContent).toContain('Enter a name for the watchlist.');
  });

  it('emits the trimmed name', () => {
    type('  Dividends  ');
    press('Save watchlist');
    expect(created).toEqual(['Dividends']);
  });

  it('refuses a blank name with a message', () => {
    component.submit();
    fixture.detectChanges();
    expect(created).toEqual([]);
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Enter a name');
  });

  it('refuses a name the market already has, whatever its case, and clears the message when typing again', () => {
    type('long-TERM ideas');
    press('Save watchlist');
    expect(created).toEqual([]);
    expect(page.querySelector('[role="status"]')?.textContent).toContain('already exists');
    type('Another');
    expect(page.querySelector('[role="status"]')).toBeNull();
  });

  it('closes from Cancel, the × button and the backdrop, but not from a click inside', () => {
    press('Cancel');
    page.querySelector<HTMLButtonElement>('.modal-close')!.click();
    page.querySelector<HTMLElement>('.modal-backdrop')!.click();
    expect(closed).toBe(3);
    page.querySelector<HTMLElement>('[role="dialog"]')!.click();
    expect(closed).toBe(3);
  });

  it('closes on Escape', () => {
    page.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toBe(1);
  });
});
