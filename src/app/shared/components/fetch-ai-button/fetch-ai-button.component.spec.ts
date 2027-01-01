import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signInAs } from '../../../core/auth/sign-in-as.testing';
import { FetchAiButtonComponent } from './fetch-ai-button.component';

const DAY = 24 * 60 * 60 * 1000;

function open(generatedAt: string | null, disabled = false) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(FetchAiButtonComponent);
  fixture.componentRef.setInput('generatedAt', generatedAt);
  fixture.componentRef.setInput('disabled', disabled);
  const pressed = vi.fn();
  fixture.componentInstance.pressed.subscribe(pressed);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  return { button: element.querySelector('button')!, text: element.textContent ?? '', pressed };
}

describe('FetchAiButtonComponent', () => {
  afterEach(() => sessionStorage.clear());

  it('lets an admin ask again on the same day', () => {
    signInAs('ADMIN');
    const { button, text, pressed } = open(new Date().toISOString());
    button.click();
    expect(text).not.toContain('Analysed today');
    expect(pressed).toHaveBeenCalledOnce();
  });

  it('stays visible but cannot be pressed for an analysis of today, and says why', () => {
    const { button, text, pressed } = open(new Date().toISOString());
    button.click();
    expect(button.disabled).toBe(true);
    expect(text).toContain('Analysed today');
    expect(pressed).not.toHaveBeenCalled();
  });

  it('can be pressed for an older analysis or none', () => {
    for (const generatedAt of [new Date(Date.now() - DAY).toISOString(), null]) {
      TestBed.resetTestingModule();
      const { button, text, pressed } = open(generatedAt);
      button.click();
      expect(text).not.toContain('Analysed today');
      expect(pressed).toHaveBeenCalledOnce();
    }
  });

  it('is disabled while the page is busy', () => {
    expect(open(null, true).button.disabled).toBe(true);
  });
});
