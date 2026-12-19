import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ProfileService } from './profile.service';
import { UserInitial, initialOf } from './user-initial';

describe('initialOf', () => {
  it('takes the first letter in capitals', () => {
    expect(initialOf('omkar')).toBe('O');
    expect(initialOf('  Akshay ')).toBe('A');
    expect(initialOf('école')).toBe('É');
  });
  it('gives nothing for a missing name', () => {
    expect(initialOf('')).toBe('');
    expect(initialOf(null)).toBe('');
  });
});

describe('UserInitial', () => {
  const getProfile = vi.fn();
  let session: { accountId: number } | null;

  function create(): UserInitial {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { session: () => session } },
        { provide: ProfileService, useValue: { getProfile } },
      ],
    });
    return TestBed.inject(UserInitial);
  }

  beforeEach(() => {
    getProfile.mockReset();
    session = { accountId: 1 };
  });

  it('reads the first name once and shows its letter', () => {
    getProfile.mockReturnValue(of({ firstName: 'Omkar' }));
    const user = create();
    expect(user.initial()).toBe('');
    user.ensureLoaded();
    user.ensureLoaded();
    expect(user.initial()).toBe('O');
    expect(getProfile).toHaveBeenCalledTimes(1);
  });

  it('shows nothing for another account until it is read', () => {
    getProfile.mockReturnValue(of({ firstName: 'Omkar' }));
    const user = create();
    user.ensureLoaded();
    session = { accountId: 2 };
    expect(user.initial()).toBe('');
    getProfile.mockReturnValue(of({ firstName: 'Akshay' }));
    user.ensureLoaded();
    expect(user.initial()).toBe('A');
  });

  it('stays empty when the name cannot be read, and tries again next time', () => {
    getProfile.mockReturnValue(throwError(() => new Error('down')));
    const user = create();
    user.ensureLoaded();
    expect(user.initial()).toBe('');
    getProfile.mockReturnValue(of({ firstName: 'Omkar' }));
    user.ensureLoaded();
    expect(user.initial()).toBe('O');
  });

  it('does nothing when nobody is signed in, and follows a name edit', () => {
    session = null;
    const user = create();
    user.ensureLoaded();
    expect(getProfile).not.toHaveBeenCalled();
    session = { accountId: 1 };
    user.setFirstName('Zed');
    expect(user.initial()).toBe('Z');
  });
});
