import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { ProfileService } from '../../core/auth/profile.service';
import { ProfileEmailComponent } from './profile-email.component';

describe('ProfileEmailComponent', () => {
  let fixture: ComponentFixture<ProfileEmailComponent>;
  let component: ProfileEmailComponent;
  let changeEmail: ReturnType<typeof vi.fn>;

  function setUp(answer: Observable<{ email: string }> = of({ email: 'new@example.com' })): void {
    changeEmail = vi.fn().mockReturnValue(answer);
    TestBed.configureTestingModule({
      imports: [ProfileEmailComponent],
      providers: [{ provide: ProfileService, useValue: { changeEmail } }],
    });
    fixture = TestBed.createComponent(ProfileEmailComponent);
    fixture.componentRef.setInput('currentEmail', 'asha@example.com');
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('shows the address in use', () => {
    setUp();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('asha@example.com');
  });

  it('does not send an incomplete form', () => {
    setUp();
    component.form.setValue({ newEmail: 'not-an-email', password: '' });
    component.requestChange();
    expect(changeEmail).not.toHaveBeenCalled();
    expect(component.errorOf('newEmail')).toBe('Enter a valid email address');
    expect(component.errorOf('password')).toBe('This is required');
  });

  it('changes the email, clears the form and tells the page the new address', () => {
    setUp();
    const emitted: string[] = [];
    component.changed.subscribe((email) => emitted.push(email));
    component.form.setValue({ newEmail: 'new@example.com', password: 'Sunrise2026' });
    component.requestChange();
    expect(changeEmail).toHaveBeenCalledWith('new@example.com', 'Sunrise2026');
    expect(component.message()).toContain('Your email is now new@example.com');
    expect(emitted).toEqual(['new@example.com']);
    expect(component.form.controls.password.value).toBe('');
  });

  it('marks the field the service refused', () => {
    setUp(throwError(() => new HttpErrorResponse({ status: 400, error: { details: { password: 'The password is not correct' } } })));
    component.form.setValue({ newEmail: 'new@example.com', password: 'WrongPass1' });
    component.requestChange();
    expect(component.errorOf('password')).toBe('The password is not correct');
    expect(component.error()).toContain('See the marked fields');
    expect(component.isSaving()).toBe(false);
  });

  it('shows a message when the service is not reachable', () => {
    setUp(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.form.setValue({ newEmail: 'new@example.com', password: 'Sunrise2026' });
    component.requestChange();
    expect(component.error()).toContain('not reachable');
  });
});
