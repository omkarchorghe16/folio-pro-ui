import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/auth/auth.service';
import { RawResponseComponent } from './raw-response.component';

describe('RawResponseComponent', () => {
  const isAdmin = signal(true);

  function render(generatedAt: string | null = '2026-12-25T10:00:00.123456Z') {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { isAdmin, isSignedIn: () => false } },
      ],
    });
    const fixture = TestBed.createComponent(RawResponseComponent);
    fixture.componentRef.setInput('kind', 'stock');
    fixture.componentRef.setInput('provider', 'GEMINI');
    fixture.componentRef.setInput('generatedAt', generatedAt);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const click = () => {
      element.querySelector('button')!.click();
      fixture.detectChanges();
    };
    return { fixture, element, click, http: TestBed.inject(HttpTestingController) };
  }

  beforeEach(() => isAdmin.set(true));

  it('has no button for a person who is not an admin, or while the analysis is being written', () => {
    isAdmin.set(false);
    expect(render().element.querySelector('button')).toBeNull();
    TestBed.resetTestingModule();
    isAdmin.set(true);
    expect(render(null).element.querySelector('button')).toBeNull();
  });

  it('shows every field the provider returned, indented or exactly as received', () => {
    const { fixture, element, click, http } = render();
    click();
    const request = http.expectOne((r) => r.url === '/api/ai/raw');
    expect(request.request.params.get('kind')).toBe('stock');
    expect(request.request.params.get('generatedAt')).toBe('2026-12-25T10:00:00.123456Z');
    request.flush({
      provider: 'GEMINI',
      generatedAt: 'x',
      parts: [{ part: 'ANSWER', model: 'gemini-x', text: '{"summary":"S","surprise":[1]}' }],
    });
    fixture.detectChanges();
    expect(element.querySelector('pre')!.textContent).toContain('\n  "surprise": [');
    element.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    fixture.detectChanges();
    expect(element.querySelector('pre')!.textContent).toBe('{"summary":"S","surprise":[1]}');
  });

  it('says why when no raw response was kept', () => {
    const { fixture, element, click, http } = render();
    click();
    http
      .expectOne((r) => r.url === '/api/ai/raw')
      .flush({ message: 'The raw response was not kept for this analysis.' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element.querySelector('[role=alert]')!.textContent).toContain('was not kept');
  });
});
