import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { FeatureAccess, FeatureFlagsService } from '../../core/features/feature-flags.service';
import { AdminAccessComponent } from './admin-access.component';

const MATRIX: FeatureAccess[] = [
  {
    key: 'ipo',
    label: 'IPO',
    access: { ADMIN: true, USER: true },
    markets: ['US', 'INDIA'],
    marketAccess: { US: { ADMIN: true, USER: false }, INDIA: { ADMIN: true, USER: true } },
  },
  { key: 'crypto', label: 'Crypto', access: { ADMIN: true, USER: false } },
  {
    key: 'mutual-funds',
    label: 'Mutual Funds',
    access: { ADMIN: true, USER: true },
    markets: ['INDIA'],
    marketAccess: { INDIA: { ADMIN: true, USER: true } },
  },
];

describe('AdminAccessComponent', () => {
  let fixture: ComponentFixture<AdminAccessComponent>;
  let service: { loadAccess: ReturnType<typeof vi.fn>; saveAccess: ReturnType<typeof vi.fn>; load: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    service = { loadAccess: vi.fn().mockReturnValue(of(MATRIX)), saveAccess: vi.fn(), load: vi.fn().mockReturnValue(of(undefined)) };
    TestBed.configureTestingModule({ imports: [AdminAccessComponent], providers: [{ provide: FeatureFlagsService, useValue: service }] });
    fixture = TestBed.createComponent(AdminAccessComponent);
    fixture.detectChanges();
  });

  const root = () => fixture.nativeElement as HTMLElement;
  const box = (label: string) => root().querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  const tick = (label: string) => {
    box(label).click();
    fixture.detectChanges();
  };
  const button = (name: string) => [...root().querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;

  it('shows one row per page with the page, US and India switches of each role on the same line', () => {
    expect(root().querySelectorAll('tbody tr').length).toBe(3);
    const ipo = root().querySelectorAll('tbody tr')[0];
    expect(ipo.querySelectorAll('input').length).toBe(6);
    // Crypto has no markets: only its two page switches, the other cells are dashes.
    const crypto = root().querySelectorAll('tbody tr')[1];
    expect(crypto.querySelectorAll('input').length).toBe(2);
    expect(crypto.querySelectorAll('.none').length).toBe(4);
    expect(box('IPO US for Users').checked).toBe(false);
    expect(box('Crypto for Users').checked).toBe(false);
    expect(root().querySelector('input[aria-label="Mutual Funds US for Users"]')).toBeNull();
  });

  it('sends nothing when a box is ticked; Submit sends only the switches that changed, in one call', () => {
    tick('Crypto for Users');
    tick('IPO India for Users');
    expect(service.saveAccess).not.toHaveBeenCalled();
    expect(root().querySelector('[role=status]')!.textContent).toContain('2 unsaved changes');
    expect(fixture.componentInstance.changes()).toEqual([
      { key: 'ipo', role: 'USER', indiaEnabled: false },
      { key: 'crypto', role: 'USER', isEnabled: true },
    ]);

    service.saveAccess.mockReturnValue(
      of([
        { ...MATRIX[0], marketAccess: { US: { ADMIN: true, USER: false }, INDIA: { ADMIN: true, USER: false } } },
        { ...MATRIX[1], access: { ADMIN: true, USER: true } },
        MATRIX[2],
      ]),
    );
    (button('Submit') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(service.saveAccess).toHaveBeenCalledTimes(1);
    expect(service.saveAccess).toHaveBeenCalledWith([
      { key: 'ipo', role: 'USER', indiaEnabled: false },
      { key: 'crypto', role: 'USER', isEnabled: true },
    ]);
    expect(service.load).toHaveBeenCalled();
    expect(root().querySelector('[role=status]')!.textContent).toContain('Saved 2 changes.');
    expect((button('Submit') as HTMLButtonElement).disabled).toBe(true);
  });

  it('has nothing to submit until a box changes, and unticking back cancels the change', () => {
    expect((button('Submit') as HTMLButtonElement).disabled).toBe(true);
    tick('Crypto for Users');
    expect((button('Submit') as HTMLButtonElement).disabled).toBe(false);
    tick('Crypto for Users');
    expect((button('Submit') as HTMLButtonElement).disabled).toBe(true);
    expect(fixture.componentInstance.changes()).toEqual([]);
  });

  it('highlights an unsaved change and Discard puts the table back to what is saved', () => {
    tick('IPO for Admins');
    expect(box('IPO for Admins').closest('td')!.classList).toContain('changed');
    (button('Discard') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(box('IPO for Admins').checked).toBe(true);
    expect(root().querySelector('td.changed')).toBeNull();
    expect(service.saveAccess).not.toHaveBeenCalled();
  });

  it('keeps the ticks and says nothing was changed when the save fails', () => {
    service.saveAccess.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    tick('Crypto for Users');
    (button('Submit') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(box('Crypto for Users').checked).toBe(true);
    expect(fixture.componentInstance.error()).toContain('not reachable');
    expect((button('Submit') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says so when the matrix could not be loaded', () => {
    service.loadAccess.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fixture.componentInstance.ngOnInit();
    expect(fixture.componentInstance.error()).toContain('not reachable');
  });
});
