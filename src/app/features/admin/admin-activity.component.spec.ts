import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { ActivityLine, SignIn } from '../../core/auth/auth.models';
import { AdminActivityComponent } from './admin-activity.component';

const sign: SignIn = {
  id: 's1',
  accountId: 7,
  createdAt: '2026-12-18T10:00:00Z',
  lastActiveAt: '2026-12-18T11:00:00Z',
  expiresAt: '2027-01-17T10:00:00Z',
  ipAddress: '10.0.0.1',
  userAgent: null,
  current: false,
};
const line = (id: number, accountId: number | null): ActivityLine => ({
  id,
  accountId,
  sessionId: null,
  event: 'LOGIN_FAILED',
  detail: 'Unknown email',
  ipAddress: null,
  userAgent: null,
  occurredAt: '2026-12-18T10:00:00Z',
});

describe('AdminActivityComponent', () => {
  let fixture: ComponentFixture<AdminActivityComponent>;
  let component: AdminActivityComponent;
  let service: { getSignIns: ReturnType<typeof vi.fn>; getActivity: ReturnType<typeof vi.fn>; endSignIn: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    service = {
      getSignIns: vi.fn().mockReturnValue(of([sign])),
      getActivity: vi.fn().mockReturnValue(of({ activity: [line(1, null)], page: 0, size: 20, total: 2 })),
      endSignIn: vi.fn().mockReturnValue(of(undefined)),
    };
    TestBed.configureTestingModule({
      imports: [AdminActivityComponent],
      providers: [{ provide: AdminAccountsService, useValue: service }],
    });
    fixture = TestBed.createComponent(AdminActivityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows active sign-ins and the activity, with — where there is no account or address', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Unknown device');
    expect(text).toContain('Failed sign-in attempt');
    expect(text).toContain('Unknown email');
    expect(text).toContain('—');
  });

  it('filters by account id, and shows everyone again when the box is empty or not a number', () => {
    component.filter(new Event('submit'), '7');
    expect(service.getActivity).toHaveBeenLastCalledWith(0, 20, 7);
    component.filter(new Event('submit'), '');
    expect(service.getActivity).toHaveBeenLastCalledWith(0, 20, null);
    component.filter(new Event('submit'), 'abc');
    expect(service.getActivity).toHaveBeenLastCalledWith(0, 20, null);
  });

  it('loads more pages of the current filter', () => {
    component.filter(new Event('submit'), '7');
    service.getActivity.mockReturnValue(of({ activity: [line(2, 7)], page: 1, size: 20, total: 2 }));
    component.showMore();
    expect(service.getActivity).toHaveBeenLastCalledWith(1, 20, 7);
    expect(component.activity().length).toBe(2);
  });

  it('ends a sign-in and reloads, or shows why it could not', () => {
    component.end(sign);
    expect(service.endSignIn).toHaveBeenCalledWith('s1');
    expect(component.message()).toContain('account 7');
    service.endSignIn.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'No such sign in' } })));
    component.end(sign);
    expect(component.error()).toBe('No such sign in');
    service.getSignIns.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    service.getActivity.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.load();
    expect(component.error()).toContain('not reachable');
    component.showMore();
    expect(component.error()).toContain('not reachable');
  });
});
