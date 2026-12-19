import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ActivityLine, SignIn } from '../../core/auth/auth.models';
import { ProfileService } from '../../core/auth/profile.service';
import { ProfileSignInsComponent } from './profile-sign-ins.component';

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
const sign = (id: string, current: boolean): SignIn => ({
  id, accountId: 7, createdAt: '2026-12-18T10:00:00Z', lastActiveAt: '2026-12-18T11:00:00Z',
  expiresAt: '2027-01-17T10:00:00Z', ipAddress: '10.0.0.1', userAgent: CHROME, current,
});
const line = (id: number): ActivityLine => ({
  id, accountId: 7, sessionId: 's1', event: 'LOGIN_SUCCESS', detail: null, ipAddress: '10.0.0.1', userAgent: CHROME,
  occurredAt: '2026-12-18T10:00:00Z',
});

describe('ProfileSignInsComponent', () => {
  let fixture: ComponentFixture<ProfileSignInsComponent>;
  let component: ProfileSignInsComponent;
  let service: { getSignIns: ReturnType<typeof vi.fn>; getActivity: ReturnType<typeof vi.fn>; endSignIn: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    service = {
      getSignIns: vi.fn().mockReturnValue(of([sign('a', true), sign('b', false)])),
      getActivity: vi.fn().mockReturnValue(of({ activity: [line(1), line(2)], page: 0, size: 2, total: 3 })),
      endSignIn: vi.fn().mockReturnValue(of(undefined)),
    };
    TestBed.configureTestingModule({ imports: [ProfileSignInsComponent], providers: [{ provide: ProfileService, useValue: service }] });
    fixture = TestBed.createComponent(ProfileSignInsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const root = () => fixture.nativeElement as HTMLElement;

  it('lists the sign-ins, marks this device and offers Sign out for the others only', () => {
    expect(root().textContent).toContain('Chrome on macOS');
    expect(root().textContent).toContain('This device');
    expect(root().querySelectorAll('.sign-ins button').length).toBe(1);
    expect(root().querySelectorAll('.activity tbody tr').length).toBe(2);
    expect(root().textContent).toContain('Signed in');
  });

  it('ends another sign-in and reloads the lists', () => {
    component.end(sign('b', false));
    expect(service.endSignIn).toHaveBeenCalledWith('b');
    expect(component.message()).toContain('Signed out Chrome on macOS');
    expect(service.getSignIns).toHaveBeenCalledTimes(2);
  });

  it('shows more activity page by page', () => {
    expect(component.hasMore()).toBe(true);
    service.getActivity.mockReturnValue(of({ activity: [line(3)], page: 1, size: 2, total: 3 }));
    component.showMore();
    expect(service.getActivity).toHaveBeenLastCalledWith(1, 10);
    expect(component.activity().length).toBe(3);
    expect(component.hasMore()).toBe(false);
  });

  it('shows a message when something cannot be loaded or ended', () => {
    service.getSignIns.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.load();
    expect(component.error()).toContain('not reachable');
    service.endSignIn.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'No such sign in' } })));
    component.end(sign('c', false));
    expect(component.error()).toBe('No such sign in');
    service.getActivity.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    component.showMore();
    expect(component.error()).toContain('could not be loaded');
  });
});
