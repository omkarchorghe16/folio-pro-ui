import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ProfileService } from '../../core/auth/profile.service';
import { ProfileSecurityComponent } from './profile-security.component';

describe('ProfileSecurityComponent', () => {
  let fixture: ComponentFixture<ProfileSecurityComponent>;
  let component: ProfileSecurityComponent;
  let changePassword: ReturnType<typeof vi.fn>;

  function setUp(answer = of(undefined)): void {
    changePassword = vi.fn().mockReturnValue(answer);
    TestBed.configureTestingModule({
      imports: [ProfileSecurityComponent],
      providers: [{ provide: ProfileService, useValue: { changePassword } }],
    });
    fixture = TestBed.createComponent(ProfileSecurityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  const fill = (current: string, next: string, confirm: string) =>
    component.form.setValue({ currentPassword: current, newPassword: next, confirmPassword: confirm });

  it('does not send an incomplete or mismatched form', () => {
    setUp();
    fill('', 'short', 'other');
    component.changePassword();
    expect(changePassword).not.toHaveBeenCalled();
    expect(component.errorOf('currentPassword')).toBe('This is required');
    expect(component.errorOf('newPassword')).not.toBe('');
    expect(component.errorOf('confirmPassword')).toBe('The passwords do not match');
    fill('old-pass1', 'lettersonly', 'lettersonly');
    expect(component.errorOf('newPassword')).toContain('letter and one digit');
  });

  it('changes the password, clears the form and says the other sign-ins ended', () => {
    setUp();
    fill('old-pass1', 'new-pass2', 'new-pass2');
    component.changePassword();
    expect(changePassword).toHaveBeenCalledWith('old-pass1', 'new-pass2');
    expect(component.message()).toContain('other sign-ins were ended');
    expect(component.form.controls.newPassword.value).toBe('');
  });

  it('marks the current password when the service says it is wrong', () => {
    setUp(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { details: { currentPassword: 'The current password is not correct' } },
          }),
      ),
    );
    fill('wrong-pass1', 'new-pass2', 'new-pass2');
    component.changePassword();
    expect(component.errorOf('currentPassword')).toBe('The current password is not correct');
    expect(component.message()).toBe('');
  });

  it('shows a general message when the service cannot be reached', () => {
    setUp(throwError(() => new HttpErrorResponse({ status: 0 })));
    fill('old-pass1', 'new-pass2', 'new-pass2');
    component.changePassword();
    expect(component.error()).toContain('not reachable');
  });
});
