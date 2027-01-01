import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminLinksPageComponent } from './admin-links-page.component';

const matrix = (groww: boolean) => [
  { key: 'ipo', label: 'IPO', access: { ADMIN: true, USER: true } },
  { key: 'link-us-finviz', label: 'Finviz', access: { ADMIN: true, USER: true } },
  { key: 'link-fund-groww', label: 'Groww', access: { ADMIN: true, USER: groww } },
];

describe('AdminLinksPageComponent', () => {
  let fixture: ComponentFixture<AdminLinksPageComponent>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const answer = (method: string) =>
    http.expectOne((request) => request.method === method && request.url.endsWith('/api/v1/admin/features'));
  const pressed = (label: string) => page().querySelector(`[aria-label="${label}"] [aria-pressed="true"]`)!.textContent!.trim();
  const press = (label: string, choice: string) => {
    [...page().querySelectorAll<HTMLButtonElement>(`[aria-label="${label}"] button`)]
      .find((button) => button.textContent!.trim() === choice)!
      .click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminLinksPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminLinksPageComponent);
    fixture.detectChanges();
  });

  it('shows a switch per website and role, without the pages', () => {
    answer('GET').flush(matrix(false));
    fixture.detectChanges();

    expect([...page().querySelectorAll('h2')].map((title) => title.textContent)).toEqual(['US stocks and ETFs', 'Mutual funds']);
    expect(page().querySelectorAll('app-choice-toggle').length).toBe(4);
    expect(pressed('Groww for Admins')).toBe('On');
    expect(pressed('Groww for Users')).toBe('Off');
  });

  it('saves a click at once, for that website and role only', () => {
    answer('GET').flush(matrix(true));
    fixture.detectChanges();
    press('Groww for Users', 'On');
    http.expectNone((request) => request.method === 'PUT');

    press('Groww for Users', 'Off');
    const save = answer('PUT');
    expect(save.request.body).toEqual({ changes: [{ key: 'link-fund-groww', role: 'USER', isEnabled: false }] });
    save.flush(matrix(false));
    fixture.detectChanges();

    expect(pressed('Groww for Users')).toBe('Off');
    expect(page().querySelector('[role=status]')!.textContent).toBe('Saved: Groww is off for users.');
    http.expectOne((request) => request.url.endsWith('/api/v1/accounts/features'));
  });

  it('keeps what is saved and says so when a change fails', () => {
    answer('GET').flush(matrix(true));
    fixture.detectChanges();
    press('Groww for Users', 'Off');
    answer('PUT').error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(pressed('Groww for Users')).toBe('On');
    expect(page().querySelector('app-error-banner')!.textContent).toContain('not reachable');
  });
});
