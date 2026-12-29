import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { QrCodeComponent } from '../../shared/components/qr-code/qr-code.component';
import { AdminInstallPageComponent } from './admin-install-page.component';

describe('AdminInstallPageComponent', () => {
  it('shows a code that opens the iOS app, not a web page, and asks for no address', () => {
    TestBed.configureTestingModule({
      imports: [AdminInstallPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(AdminInstallPageComponent);
    fixture.detectChanges();
    const code = fixture.debugElement.query(By.directive(QrCodeComponent)).componentInstance as QrCodeComponent;
    expect(code.value).toBe('foliopro://open');
    expect((fixture.nativeElement as HTMLElement).querySelector('.install input')).toBeNull();
  });
});
