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
  let service: { loadAccess: ReturnType<typeof vi.fn>; setAccess: ReturnType<typeof vi.fn>; load: ReturnType<typeof vi.fn> };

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
});
