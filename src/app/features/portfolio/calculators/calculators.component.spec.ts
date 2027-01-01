import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CalculatorsComponent } from './calculators.component';

describe('CalculatorsComponent', () => {
  let fixture: ComponentFixture<CalculatorsComponent>;
  const page = () => fixture.nativeElement as HTMLElement;
  const results = () => [...page().querySelectorAll('dd')].map((value) => value.textContent!.trim());
  const click = (label: string) => {
    [...page().querySelectorAll('button')].find((button) => button.textContent!.trim() === label)!.click();
    fixture.detectChanges();
  };
  const type = (label: string, text: string) => {
    const input = [...page().querySelectorAll('label')].find((field) => field.textContent!.includes(label))!.querySelector('input')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(CalculatorsComponent);
    fixture.componentRef.setInput('markets', ['US', 'India']);
    fixture.detectChanges();
  });

  it('shows what one amount grows to, in the chosen currency', () => {
    click('US');
    click('One-time investment');
    type('Amount', '1000');
    type('Return', '10');
    type('Years', '2');
    expect(results()).toEqual(['$1,210', '$1,000', '$210']);
    expect(page().querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('says what to invest each month to reach an amount', () => {
    click('US');
    click('Reach an amount');
    type('Amount to reach', '1200');
    type('Return', '0');
    type('Years', '1');
    expect(results()).toEqual(['$100', '$1,200', '$0']);
  });

  it('asks for usable numbers instead of showing a result', () => {
    type('Years', '2.5');
    expect(page().querySelector('[role="alert"]')!.textContent).toContain('whole number');
    type('Years', 'ten');
    expect(page().querySelector('[role="alert"]')!.textContent).toContain('Use numbers');
    expect(results()).toEqual([]);
  });
});
