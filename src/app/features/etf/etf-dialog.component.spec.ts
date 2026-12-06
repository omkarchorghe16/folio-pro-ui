import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { EtfGroup } from '../../core/models/etf.models';
import { EtfCatalogService } from '../../core/services/etf-catalog.service';
import { EtfDialogComponent, EtfDialogMode } from './etf-dialog.component';

const groups: EtfGroup[] = [
  { id: 1, kind: 'TYPE', name: 'Large cap', sortOrder: 1, etfIds: [] },
  { id: 2, kind: 'SECTOR', name: 'Banking', sortOrder: 1, etfIds: [] },
];

describe('EtfDialogComponent', () => {
  const addEtf = vi.fn();
  const addGroup = vi.fn();
  let fixture: ComponentFixture<EtfDialogComponent>;
  let page: HTMLElement;
  const added = vi.fn();

  function render(mode: EtfDialogMode, presetGroupId: number | null = null): void {
    TestBed.configureTestingModule({ imports: [EtfDialogComponent], providers: [{ provide: EtfCatalogService, useValue: { addEtf, addGroup } }] });
    fixture = TestBed.createComponent(EtfDialogComponent);
    fixture.componentRef.setInput('market', 'India');
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('groups', groups);
    fixture.componentRef.setInput('presetGroupId', presetGroupId);
    fixture.componentInstance.added.subscribe(added);
    fixture.detectChanges();
    page = fixture.nativeElement as HTMLElement;
  }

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
    addEtf.mockReset().mockReturnValue(of({}));
    addGroup.mockReset().mockReturnValue(of({}));
    added.mockReset();
  });

  it('asks for a symbol and a group before adding an ETF', () => {
    render('ETF');
    submit();
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('Enter the ETF symbol');

    type('symbol', 'niftybees');
    submit();
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('Pick at least one type or sector');
    expect(addEtf).not.toHaveBeenCalled();
  });

  it('adds an ETF to the groups ticked, starting with the group it was opened from', () => {
    render('ETF', 2);
    expect(page.querySelector('#etf-dialog-title')!.textContent).toContain('Add an ETF to India');
    page.querySelectorAll<HTMLInputElement>('.etf-group-option input')[0].click();
    type('symbol', ' niftybees ');
    type('name', 'Nippon Nifty 50');

    submit();

    expect(addEtf).toHaveBeenCalledWith('India',
      { symbol: 'niftybees', name: 'Nippon Nifty 50', notes: null, categoryIds: [2, 1] });
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('adds a type or a sector with a name and an optional description', () => {
    render('SECTOR');
    expect(page.querySelector('#etf-dialog-title')!.textContent).toContain('Add an India sector');
    submit();
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('Enter a sector name.');

    type('name', 'Banking');
    type('description', 'Bank ETFs');
    submit();

    expect(addGroup).toHaveBeenCalledWith('India', { kind: 'SECTOR', name: 'Banking', description: 'Bank ETFs' });
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('shows why adding failed and stays open', () => {
    addGroup.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 409, error: { message: 'There is already a group called Banking.' } })));
    render('SECTOR');
    type('name', 'Banking');

    submit();

    expect(page.querySelector('[role="alert"]')!.textContent).toContain('There is already a group called Banking.');
    expect(added).not.toHaveBeenCalled();
    expect(page.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });
});
