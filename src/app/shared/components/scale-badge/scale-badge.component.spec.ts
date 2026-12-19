import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SizeClass } from '../../../core/sectors/sector-research.models';
import { ScaleBadgeComponent } from './scale-badge.component';

function render(scale: SizeClass | null | undefined, size?: string | null): HTMLElement {
  const fixture = TestBed.createComponent(ScaleBadgeComponent);
  fixture.componentRef.setInput('scale', scale);
  fixture.componentRef.setInput('size', size);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('ScaleBadgeComponent', () => {
  it('highlights small and mid sizes, the ideas beyond the big names', () => {
    expect(render('SMALL', '$1.2B').querySelector('.badge.highlight')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Small · $1.2B');
    expect(render('MID').querySelector('.badge.highlight')?.textContent?.trim()).toBe('Mid');
  });

  it('mutes a large size', () => {
    const badge = render('LARGE', '$300B').querySelector('.badge');
    expect(badge?.classList.contains('highlight')).toBe(false);
    expect(badge?.textContent).toContain('Large');
  });

  it('shows nothing when the size is unknown, as in an analysis saved earlier', () => {
    expect(render('').querySelector('.badge')).toBeNull();
    expect(render(undefined).querySelector('.badge')).toBeNull();
    expect(render(null).querySelector('.badge')).toBeNull();
  });
});
