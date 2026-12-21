import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { ProfileService } from '../../core/auth/profile.service';
import { ProfileRecoveryComponent } from './profile-recovery.component';

describe('ProfileRecoveryComponent', () => {
  let fixture: ComponentFixture<ProfileRecoveryComponent>;
  let component: ProfileRecoveryComponent;
  let createRecoveryCode: ReturnType<typeof vi.fn>;

  function setUp(answer: Observable<{ recoveryCode: string }> = of({ recoveryCode: 'K7QD-M2XP-9TBH-4WVE' }), hasCode = true): void {
    createRecoveryCode = vi.fn().mockReturnValue(answer);
    TestBed.configureTestingModule({
      imports: [ProfileRecoveryComponent],
      providers: [{ provide: ProfileService, useValue: { createRecoveryCode } }],
    });
    fixture = TestBed.createComponent(ProfileRecoveryComponent);
    fixture.componentRef.setInput('hasCode', hasCode);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('asks an old account without a code to make one', () => {
    setUp(undefined, false);
    expect(text()).toContain('You have no recovery code yet');
    expect(text()).toContain('Make my recovery code');
  });

  it('needs the password before it makes a code', () => {
    setUp();
    component.make();
    expect(createRecoveryCode).not.toHaveBeenCalled();
    expect(component.problem()).toContain('Enter your password');
  });

  it('makes the code with the password, shows it once and tells the page', () => {
    setUp();
    let told = 0;
    component.made.subscribe(() => told++);
    component.form.setValue({ currentPassword: 'Sunrise2026' });
    component.make();
    fixture.detectChanges();
    expect(createRecoveryCode).toHaveBeenCalledWith('Sunrise2026');
    expect(text()).toContain('K7QD-M2XP-9TBH-4WVE');
    expect(component.form.controls.currentPassword.value).toBe('');
    expect(told).toBe(1);
  });

  it('marks the password field when the password is wrong', () => {
    setUp(throwError(() => new HttpErrorResponse({ status: 400, error: { details: { currentPassword: 'The password is not correct' } } })));
    component.form.setValue({ currentPassword: 'Wrong-pass1' });
    component.make();
    expect(component.problem()).toBe('The password is not correct');
    expect(component.newCode()).toBe('');
  });

  it('shows a message when the service is not reachable', () => {
    setUp(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.form.setValue({ currentPassword: 'Sunrise2026' });
    component.make();
    expect(component.error()).toContain('not reachable');
  });
});
