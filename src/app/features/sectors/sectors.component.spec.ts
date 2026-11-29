import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { ResearchSector } from '../../core/models/sector-research.models';
import { SectorsComponent } from './sectors.component';

const SECTORS = '/api/research/sectors?market=US';
const FAVORITES = `${environment.apiBaseUrl}/api/v1/users/${environment.currentUserId}/favorite-sectors/us`;

const sectors: ResearchSector[] = ['Aviation', 'Banking', 'Chemicals']
  .map((name, index) => ({ id: index + 1, name, description: null, builtIn: true, savedProviders: [] }));

/** A failure keeps the report from asking AI by itself. */
function emptyState(industryId: number | null) {
  return {
    sectorId: 2, sectorName: 'Banking', industryId, description: null, market: 'US', analyses: [], pending: [],
    failures: [{ provider: 'GEMINI', message: 'Gemini request failed' }], providers: [],
  };
}

describe('SectorsComponent', () => {
  let fixture: ComponentFixture<SectorsComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SectorsComponent);
    fixture.detectChanges();
    http.expectOne(SECTORS).flush(sectors);
  });

  afterEach(() => http.verify());

  function names(): string[] {
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll('.sector-name'), (name) => (name as Element).textContent!.trim());
  }

  function star(sector: string): HTMLButtonElement {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(`button[aria-label="Favorite ${sector}"]`);
  }

  function loadFavorites(sectorIds: number[]): void {
    http.expectOne(FAVORITES).flush({ userId: 1, market: 'US', sectorIds });
  }

  it('lists favorite sectors first', () => {
    loadFavorites([3]);

    expect(names()).toEqual(['Chemicals', 'Aviation', 'Banking']);
    expect(star('Chemicals').getAttribute('aria-pressed')).toBe('true');
  });

  it('moves a starred sector to the top and saves it without opening it', () => {
    loadFavorites([]);

    star('Banking').click();

    const request = http.expectOne(`${FAVORITES}/2`);
    expect(request.request.body).toEqual({ isFavorite: true });
    request.flush(null);
    expect(names()).toEqual(['Banking', 'Aviation', 'Chemicals']);
    expect(fixture.componentInstance.selected()).toBeNull();
  });

  it('puts the sector back and says so when saving fails', () => {
    loadFavorites([]);

    star('Banking').click();
    http.expectOne(`${FAVORITES}/2`).flush(null, { status: 500, statusText: 'Server Error' });

    expect(names()).toEqual(['Aviation', 'Banking', 'Chemicals']);
    expect(fixture.nativeElement.textContent).toContain('could not be saved');
  });

  it('keeps the list usable and the stars off when favorites cannot be loaded', () => {
    http.expectOne(FAVORITES).flush(null, { status: 500, statusText: 'Server Error' });

    expect(names()).toEqual(['Aviation', 'Banking', 'Chemicals']);
    expect(star('Banking').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Favorites could not be loaded');
  });

  const INDUSTRIES = '/api/research/sectors/2/industries?market=US';
  const industry: ResearchSector =
    { id: 9, name: 'Digital Banks', description: null, builtIn: true, savedProviders: [] };

  function press(selector: string, text: string): void {
    fixture.detectChanges();
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll(selector));
    buttons.find((button) => button.textContent!.includes(text))!.click();
    fixture.detectChanges();
  }

  it('lists the industries under the picked sector and reports on the picked one', () => {
    loadFavorites([]);
    press('.sector-pick', 'Banking');
    http.expectOne('/api/research/sectors/2/analyses?market=US').flush(emptyState(null));
    http.expectOne(INDUSTRIES).flush([industry]);

    press('.industry-list .sector-pick', 'Digital Banks');

    http.expectOne('/api/research/sectors/2/industries/9/analyses?market=US').flush(emptyState(9));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.breadcrumb').textContent).toContain('Banking › Digital Banks');

    press('.breadcrumb button', 'Back');
    http.expectOne('/api/research/sectors/2/analyses?market=US').flush(emptyState(null));
    expect(fixture.nativeElement.querySelector('.breadcrumb')).toBeNull();
  });
});
