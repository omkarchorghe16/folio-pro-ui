import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AiProviderNameComponent } from './ai-provider-name.component';

function render(provider: 'GEMINI' | 'GROQ' | 'CLAUDE'): HTMLElement {
  const fixture = TestBed.createComponent(AiProviderNameComponent);
  fixture.componentRef.setInput('provider', provider);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('AiProviderNameComponent', () => {
  it('shows a Paid badge next to Claude only', () => {
    expect(render('CLAUDE').textContent).toContain('Claude');
    expect(render('CLAUDE').querySelector('app-badge')?.textContent?.trim()).toBe('Paid');
    expect(render('GEMINI').textContent?.trim()).toBe('Gemini');
    expect(render('GROQ').querySelector('app-badge')).toBeNull();
  });
});
