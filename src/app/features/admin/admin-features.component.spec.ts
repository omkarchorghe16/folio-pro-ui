import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Feature, FeatureFlagsService } from '../../core/features/feature-flags.service';
import { signal } from '@angular/core';
import { AdminFeaturesComponent } from './admin-features.component';

const LIST: Feature[] = [
  { key: 'ipo', label: 'IPO', isEnabled: true },
  { key: 'crypto', label: 'Crypto', isEnabled: false },
];

describe('AdminFeaturesComponent', () => {
  let fixture: ComponentFixture<AdminFeaturesComponent>;
  let service: { features: ReturnType<typeof signal<Feature[] | null>>; load: ReturnType<typeof vi.fn>; setEnabled: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    service = { features: signal<Feature[] | null>(LIST), load: vi.fn().mockReturnValue(of(undefined)), setEnabled: vi.fn() };
    TestBed.configureTestingModule({ imports: [AdminFeaturesComponent], providers: [{ provide: FeatureFlagsService, useValue: service }] });
    fixture = TestBed.createComponent(AdminFeaturesComponent);
    fixture.detectChanges();
  });

  const boxes = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[role="switch"]')];

  it('shows a switch per page, on or off', () => {
    expect(boxes().map((box) => box.checked)).toEqual([true, false]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Off');
  });

  it('saves a change and reloads nothing else', () => {
    service.setEnabled.mockReturnValue(of({ key: 'crypto', label: 'Crypto', isEnabled: true }));
    boxes()[1].click();
    expect(service.setEnabled).toHaveBeenCalledWith('crypto', true);
    expect(fixture.componentInstance.error()).toBe('');
  });

  it('puts the switch back and says why when the save fails', () => {
    service.setEnabled.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    boxes()[0].click();
    fixture.detectChanges();
    expect(boxes()[0].checked).toBe(true);
    expect(fixture.componentInstance.error()).toContain('not reachable');
  });

  it('says so when the list could not be loaded', () => {
    service.features.set(null);
    fixture.componentInstance.ngOnInit();
    expect(fixture.componentInstance.error()).toContain('could not be loaded');
  });
});
