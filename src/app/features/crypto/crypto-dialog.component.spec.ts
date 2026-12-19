import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CryptoCatalogService } from '../../core/crypto/crypto-catalog.service';
import { CryptoGroup } from '../../core/crypto/crypto.models';
import { CryptoDialogComponent } from './crypto-dialog.component';

const GROUPS: CryptoGroup[] = [
  { id: 1, name: 'Layer 1', sortOrder: 1, favorite: false, coinIds: [] },
  { id: 2, name: 'DeFi', sortOrder: 2, favorite: false, coinIds: [] },
];

describe('CryptoDialogComponent', () => {
  const addGroup = vi.fn();
  const addCoin = vi.fn();
  let fixture: ComponentFixture<CryptoDialogComponent>;
  let component: CryptoDialogComponent;
  let page: HTMLElement;
  let added: number;

  function render(mode: 'group' | 'coin', preselected: number | null = null): void {
    TestBed.configureTestingModule({
      imports: [CryptoDialogComponent],
      providers: [{ provide: CryptoCatalogService, useValue: { addGroup, addCoin } }],
    });
    fixture = TestBed.createComponent(CryptoDialogComponent);
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('groups', GROUPS);
    fixture.componentRef.setInput('preselected', preselected);
    component = fixture.componentInstance;
    added = 0;
    component.added.subscribe(() => added++);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const submit = (): void => {
    component.save(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    addGroup.mockReset();
    addCoin.mockReset();
    HTMLDialogElement.prototype.showModal = vi.fn();
  });

  it('titles itself by mode', () => {
    render('group');
    expect(page.querySelector('h2')?.textContent).toBe('Add a group of coins');
    fixture.destroy();
    TestBed.resetTestingModule();
    render('coin');
    expect(page.querySelector('h2')?.textContent).toBe('Add a coin');
    expect(page.querySelectorAll('input[type="checkbox"]').length).toBe(2);
  });

  it('asks for a group name, then adds the group with a null empty description', () => {
    addGroup.mockReturnValue(of({}));
    render('group');
    submit();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Enter a group name');
    component.name.set('  Layer 2 ');
    component.description.set(' ');
    submit();
    expect(addGroup).toHaveBeenCalledWith({ name: 'Layer 2', description: null });
    expect(added).toBe(1);
  });

  it('ticks the preselected group first and lets the person toggle groups', () => {
    render('coin', 2);
    fixture.detectChanges();
    expect([...component.chosen()]).toEqual([2]);
    component.toggle(1);
    component.toggle(2);
    expect([...component.chosen()]).toEqual([1]);
  });

  it('checks the ticker and the group before adding a coin', () => {
    render('coin');
    component.symbol.set('b t c');
    submit();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('letters and digits');
    component.symbol.set('btc');
    submit();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('at least one group');
    expect(addCoin).not.toHaveBeenCalled();
  });

  it('adds a coin with an upper-case ticker and the chosen groups', () => {
    addCoin.mockReturnValue(of({}));
    render('coin');
    component.symbol.set(' btc ');
    component.name.set('Bitcoin');
    component.toggle(1);
    submit();
    expect(addCoin).toHaveBeenCalledWith({ symbol: 'BTC', name: 'Bitcoin', notes: null, categoryIds: [1] });
    expect(added).toBe(1);
  });

  it('says the service message when adding fails, and allows another try', () => {
    addGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Group exists' } })));
    render('group');
    component.name.set('DeFi');
    submit();
    expect(page.querySelector('[role="alert"]')?.textContent?.trim()).not.toBe('');
    expect(component.saving()).toBe(false);
    expect(added).toBe(0);
  });

  it('offers to add a group first when there are none', () => {
    TestBed.configureTestingModule({
      imports: [CryptoDialogComponent],
      providers: [{ provide: CryptoCatalogService, useValue: { addGroup, addCoin } }],
    });
    fixture = TestBed.createComponent(CryptoDialogComponent);
    fixture.componentRef.setInput('mode', 'coin');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Add a group first.');
  });

  it('closes from Cancel and from Escape, but not while saving', () => {
    render('group');
    let closed = 0;
    component.closed.subscribe(() => closed++);
    page.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    [...page.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Cancel')!.click();
    expect(closed).toBe(2);
    component.saving.set(true);
    component.requestClose();
    expect(closed).toBe(2);
  });
});
