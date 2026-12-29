import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminInstallPageComponent } from './admin-install-page.component';

describe('AdminInstallPageComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [AdminInstallPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });
  afterEach(() => localStorage.clear());

  function open(): { fixture: ComponentFixture<AdminInstallPageComponent>; page: HTMLElement } {
    const fixture = TestBed.createComponent(AdminInstallPageComponent);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  async function submit(fixture: ComponentFixture<AdminInstallPageComponent>, address: string): Promise<void> {
    // The form takes its fields a moment after the first render.
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const input = page.querySelector<HTMLInputElement>('#phone-address')!;
    input.value = address;
    input.dispatchEvent(new Event('input'));
    page.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
  }

  it('asks for the name of the Mac on localhost, then links the code to the install page and remembers it', async () => {
    const { fixture, page } = open();
    expect(page.querySelector('app-qr-code')).toBeNull();
    await submit(fixture, 'Demo-Mac');
    expect(page.querySelector('app-qr-code')).not.toBeNull();
    expect(page.querySelector('a.link')!.getAttribute('href')).toBe('http://demo-mac.local:8090/install');
    expect(open().page.querySelector('a.link')!.textContent).toBe('http://demo-mac.local:8090/install');
  });

  it('explains an address a phone cannot open and shows no code for it', async () => {
    const { fixture, page } = open();
    await submit(fixture, 'http://localhost:8090');
    expect(page.querySelector('[role="alert"]')!.textContent).toContain('works only on this Mac');
    expect(page.querySelector('app-qr-code')).toBeNull();
  });
});
