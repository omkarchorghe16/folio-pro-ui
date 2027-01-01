import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  it('has no start page choice, and saves a change', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(FeatureFlagsService).features.set([
      { key: 'dashboard', label: 'Dashboard', isEnabled: true },
      { key: 'crypto', label: 'Crypto', isEnabled: false },
      { key: 'sectors', label: 'Sectors', isEnabled: true },
    ]);
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url.endsWith('/api/v1/accounts/me/preferences'))
      .flush({
        defaultMarket: 'US',
        hideAmounts: false,
        dateFormat: 'DMY',
        numberFormat: 'AUTO',
        compactTables: false,
        aiProvider: 'GEMINI',
        theme: 'DARK',
      });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#start-page')).toBeNull();
    const save = root.querySelector('button[type=submit]') as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    const markets = [...root.querySelectorAll<HTMLButtonElement>('app-market-toggle button')];
    markets.find((button) => button.textContent!.includes('India'))!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(save.disabled).toBe(false);

    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    const request = http.expectOne((req) => req.method === 'PUT' && req.url.endsWith('/api/v1/accounts/me/preferences'));
    expect(request.request.body).toEqual({
      startPage: null,
      defaultMarket: 'INDIA',
      hideAmounts: false,
      dateFormat: 'DMY',
      numberFormat: 'AUTO',
      compactTables: false,
      aiProvider: 'GEMINI',
      theme: 'DARK',
    });
    request.flush({
      defaultMarket: 'INDIA',
      hideAmounts: false,
      dateFormat: 'DMY',
      numberFormat: 'AUTO',
      compactTables: false,
      aiProvider: 'GEMINI',
      theme: 'DARK',
    });
    fixture.detectChanges();
    expect(root.querySelector('[role=status]')?.textContent).toContain('Saved');
  });
});
