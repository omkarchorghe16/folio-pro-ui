import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { FeatureAccess, FeatureFlagsService } from '../../core/features/feature-flags.service';
import { AdminAccessComponent } from './admin-access.component';

const MATRIX: FeatureAccess[] = [
  { key: 'ipo', label: 'IPO', access: { ADMIN: true, USER: true } },
  { key: 'crypto', label: 'Crypto', access: { ADMIN: true, USER: false } },
];

describe('AdminAccessComponent', () => {
  let fixture: ComponentFixture<AdminAccessComponent>;
  let service: { loadAccess: ReturnType<typeof vi.fn>; setAccess: ReturnType<typeof vi.fn>; setMarketAccess?: ReturnType<typeof vi.fn>; load: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    service = { loadAccess: vi.fn().mockReturnValue(of(MATRIX)), setAccess: vi.fn(), load: vi.fn().mockReturnValue(of(undefined)) };
    TestBed.configureTestingModule({ imports: [AdminAccessComponent], providers: [{ provide: FeatureFlagsService, useValue: service }] });
    fixture = TestBed.createComponent(AdminAccessComponent);
    fixture.detectChanges();
  });

  const boxes = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[role="switch"]')];

  it('shows a switch for each page and role', () => {
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Admins');
    expect(boxes().map((box) => box.checked)).toEqual([true, true, true, false]);
    expect(boxes()[3].getAttribute('aria-label')).toBe('Crypto for Users');
  });

  it('saves one cell and shows the matrix the server answers', () => {
    service.setAccess.mockReturnValue(of([MATRIX[0], { ...MATRIX[1], access: { ADMIN: true, USER: true } }]));
    boxes()[3].click();
    fixture.detectChanges();
    expect(service.setAccess).toHaveBeenCalledWith('crypto', 'USER', true);
    expect(boxes()[3].checked).toBe(true);
    expect(service.load).toHaveBeenCalled();
  });

  it('puts the switch back and says why when the save fails', () => {
    service.setAccess.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    boxes()[0].click();
    fixture.detectChanges();
    expect(boxes()[0].checked).toBe(true);
    expect(fixture.componentInstance.error()).toContain('not reachable');
  });

  it('says so when the matrix could not be loaded', () => {
    service.loadAccess.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fixture.componentInstance.ngOnInit();
    expect(fixture.componentInstance.error()).toContain('not reachable');
  });

  it('shows a US and an India switch under each role for a page that has markets, and saves one', () => {
    const withMarkets: FeatureAccess[] = [{
      key: 'ipo', label: 'IPO', access: { ADMIN: true, USER: true }, markets: ['US', 'INDIA'],
      marketAccess: { US: { ADMIN: true, USER: false }, INDIA: { ADMIN: true, USER: true } },
    }];
    service.loadAccess.mockReturnValue(of(withMarkets));
    fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    const labels = boxes().map((box) => box.getAttribute('aria-label'));
    expect(labels).toEqual(['IPO for Admins', 'IPO US for Admins', 'IPO India for Admins', 'IPO for Users', 'IPO US for Users', 'IPO India for Users']);
    expect(boxes().map((box) => box.checked)).toEqual([true, true, true, true, false, true]);

    service.setMarketAccess = vi.fn().mockReturnValue(of([{ ...withMarkets[0], marketAccess: { US: { ADMIN: true, USER: true }, INDIA: { ADMIN: true, USER: true } } }]));
    boxes()[4].click();
    fixture.detectChanges();
    expect(service.setMarketAccess).toHaveBeenCalledWith('ipo', 'USER', 'US', true);
    expect(boxes()[4].checked).toBe(true);
    expect(service.load).toHaveBeenCalled();
  });

  it('puts a market switch back and says why when saving it fails', () => {
    service.loadAccess.mockReturnValue(of([{ key: 'ipo', label: 'IPO', access: { ADMIN: true, USER: true }, markets: ['US'], marketAccess: { US: { ADMIN: true, USER: true } } }]));
    fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    service.setMarketAccess = vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    boxes()[1].click();
    fixture.detectChanges();
    expect(boxes()[1].checked).toBe(true);
    expect(fixture.componentInstance.error()).toContain('not reachable');
  });
});
