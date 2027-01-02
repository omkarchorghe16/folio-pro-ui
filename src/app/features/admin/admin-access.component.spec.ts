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

  it('has the website links below the pages, for both roles in every app, saved by the same Submit', () => {
    const links: FeatureAccess[] = [
      { key: 'link-us-etf-finviz', label: 'Finviz', access: { ADMIN: true, USER: true } },
      { key: 'link-ipo-us-google', label: 'Google', access: { ADMIN: true, USER: false } },
    ];
    service.loadAccess.mockReturnValue(of([...MATRIX, ...links]));
    button('iOS').click();
    fixture.detectChanges();
    const toggle = (label: string) => root().querySelector(`[role=group][aria-label="${label}"]`)!;
    const pressed = (label: string) => toggle(label).querySelector('[aria-pressed="true"]')!.textContent!.trim();

    expect(root().querySelectorAll('.table-card tbody tr').length).toBe(3);
    expect([...root().querySelectorAll('app-admin-access-links h3')].map((title) => title.textContent)).toEqual(['US ETFs', 'IPO']);
    expect(pressed('IPO, Google search, US IPOs for Users')).toBe('Off');
    expect(pressed('US ETFs, Finviz for Admins')).toBe('On');

    tick('Crypto for Users');
    [...toggle('US ETFs, Finviz for Admins').querySelectorAll('button')].find((choice) => choice.textContent!.trim() === 'Off')!.click();
    fixture.detectChanges();
    expect(service.saveAccess).not.toHaveBeenCalled();
    expect(pressed('US ETFs, Finviz for Admins')).toBe('Off');
    expect(root().querySelectorAll('app-admin-access-links td.changed').length).toBe(1);
    expect(root().querySelector('[role=status]')!.textContent).toContain('2 unsaved changes');

    service.saveAccess.mockReturnValue(of([...MATRIX, ...links]));
    button('Submit').click();
    expect(service.saveAccess).toHaveBeenCalledExactlyOnceWith('IOS', [
      { key: 'crypto', role: 'USER', isEnabled: true },
      { key: 'link-us-etf-finviz', role: 'ADMIN', isEnabled: false },
    ]);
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
    expect(service.saveAccess).toHaveBeenCalledWith('WEB', [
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

  it('has a table of its own for each phone app, for users only, and keeps unsaved ticks while another app is shown', () => {
    expect(service.loadAccess).toHaveBeenCalledWith('WEB');
    tick('Crypto for Users');
    button('iOS').click();
    fixture.detectChanges();

    expect(service.loadAccess).toHaveBeenLastCalledWith('IOS');
    expect(box('IPO for Users').checked).toBe(true);
    expect(box('IPO for Admins')).toBeNull();
    expect(root().textContent).toContain('an admin sees every page in the iOS app');
    // The unsaved tick belongs to the web app: it is named on its button and not sent with the iOS change.
    expect(box('Crypto for Users').checked).toBe(false);
    expect(root().querySelector('.platforms')!.textContent!.replace(/\s+/g, ' ')).toContain('Web (1 unsaved)');
    tick('IPO for Users');
    service.saveAccess.mockReturnValue(of([{ ...MATRIX[0], access: { ADMIN: true, USER: false } }, MATRIX[1], MATRIX[2]]));
    button('Submit').click();
    fixture.detectChanges();
    expect(service.saveAccess).toHaveBeenCalledExactlyOnceWith('IOS', [{ key: 'ipo', role: 'USER', isEnabled: false }]);
    expect(service.load).not.toHaveBeenCalled();
    expect(box('IPO for Users').checked).toBe(false);

    fixture.componentInstance.choose('WEB');
    fixture.detectChanges();
    expect(service.loadAccess).toHaveBeenCalledTimes(2);
    expect(box('IPO for Users').checked).toBe(true);
    expect(box('Crypto for Users').checked).toBe(true);
  });
});
