import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RecoveryCodeComponent } from './recovery-code.component';

describe('RecoveryCodeComponent', () => {
  let fixture: ComponentFixture<RecoveryCodeComponent>;
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    TestBed.configureTestingModule({ imports: [RecoveryCodeComponent] });
    fixture = TestBed.createComponent(RecoveryCodeComponent);
    fixture.componentRef.setInput('code', 'K7QD-M2XP-9TBH-4WVE');
    fixture.detectChanges();
  });

  const buttons = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];

  it('shows the code and says it is shown only once', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('K7QD-M2XP-9TBH-4WVE');
    expect(text).toContain('only now');
  });

  it('copies the code to the clipboard', async () => {
    buttons()
      .find((button) => button.textContent?.trim() === 'Copy')!
      .click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(writeText).toHaveBeenCalledWith('K7QD-M2XP-9TBH-4WVE');
    expect(buttons().some((button) => button.textContent?.trim() === 'Copied')).toBe(true);
  });

  it('downloads the code as a text file', () => {
    const create = vi.fn().mockReturnValue('blob:code');
    const revoke = vi.fn();
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    buttons()
      .find((button) => button.textContent?.trim() === 'Download')!
      .click();
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith('blob:code');
    click.mockRestore();
  });

  it('tells the page when the box is ticked and cleared', () => {
    const seen: boolean[] = [];
    fixture.componentInstance.confirmed.subscribe((value) => seen.push(value));
    const box = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type=checkbox]')!;
    box.click();
    box.click();
    expect(seen).toEqual([true, false]);
  });
});
