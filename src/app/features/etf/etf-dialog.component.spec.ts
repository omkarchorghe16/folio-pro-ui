import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { EtfCatalogService } from '../../core/etf/etf-catalog.service';
import { EtfDialogComponent } from './etf-dialog.component';

describe('EtfDialogComponent', () => {
  const addGroup = vi.fn();
  const added = vi.fn();
  let fixture: ComponentFixture<EtfDialogComponent>;
  let page: HTMLElement;

  const type = (name: string, value: string): void => {
    const input = page.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = (): void => {
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    addGroup.mockReset().mockReturnValue(of({}));
    added.mockReset();
    TestBed.configureTestingModule({ imports: [EtfDialogComponent], providers: [{ provide: EtfCatalogService, useValue: { addGroup } }] });
    fixture = TestBed.createComponent(EtfDialogComponent);
    fixture.componentRef.setInput('market', 'India');
    fixture.componentInstance.added.subscribe(added);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
  });

  it('asks for a name before adding an ETF type', () => {
    expect(page.querySelector('app-dialog h2')!.textContent).toContain('Add an India ETF type');

    submit();

    expect(page.querySelector('[role="alert"]')!.textContent).toContain('Enter an ETF type name.');
    expect(addGroup).not.toHaveBeenCalled();
  });

  it('adds an ETF type with an optional description', () => {
    type('name', ' Nifty 50 ');
    type('description', 'Large companies');

    submit();

    expect(addGroup).toHaveBeenCalledWith('India', { kind: 'TYPE', name: 'Nifty 50', description: 'Large companies' });
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('shows why adding failed and stays open', () => {
    addGroup.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'There is already a group called Gold.' },
          }),
      ),
    );
    type('name', 'Gold');

    submit();

    expect(page.querySelector('[role="alert"]')!.textContent).toContain('There is already a group called Gold.');
    expect(added).not.toHaveBeenCalled();
    expect(page.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });
});
