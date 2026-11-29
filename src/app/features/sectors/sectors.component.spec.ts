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

describe('SectorsComponent favorites', () => {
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
});
