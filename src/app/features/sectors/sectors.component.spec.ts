import { signInAs } from '../../core/auth/sign-in-as.testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { ResearchSector } from '../../core/sectors/sector-research.models';
import { SectorsComponent } from './sectors.component';
import { currentUserId } from '../../core/auth/current-user';

const SECTORS = '/api/research/sectors?market=US';
const FAVORITES = `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/favorite-sectors/us`;
const ORDER = `${environment.apiBaseUrl}/api/v1/users/${currentUserId()}/sector-order/us`;

const sectors: ResearchSector[] = ['Aviation', 'Banking', 'Chemicals'].map((name, index) => ({
  id: index + 1,
  name,
  description: null,
  builtIn: true,
  savedProviders: [],
}));

/** A failure keeps the report from asking AI by itself. */
function emptyState(industryId: number | null) {
  return {
    sectorId: 2,
    sectorName: 'Banking',
    industryId,
    description: null,
    market: 'US',
    analyses: [],
    pending: [],
    failures: [{ provider: 'GEMINI', message: 'Gemini request failed' }],
    providers: [],
  };
}

describe('SectorsComponent', () => {
  let fixture: ComponentFixture<SectorsComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    HTMLDialogElement.prototype.showModal = vi.fn();
    signInAs('ADMIN');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SectorsComponent);
    fixture.detectChanges();
    http.expectOne(SECTORS).flush(sectors);
  });

  afterEach(() => {
    // A signed-in session makes the top bar ask for the person's name; that is not what these specs are about.
    http.match((request) => request.url.includes('/api/v1/accounts/'));
    // An admin's analysis page asks whether Claude is available; these specs are not about that either.
    http.match('/api/ai/providers');
    // The default view lists the newest analyses.
    http.match((request) => request.url === '/api/analyses/latest');
    http.verify();
    sessionStorage.clear();
  });

  function names(): string[] {
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll('.sector-name'), (name) => (name as Element).textContent!.trim());
  }

  function star(sector: string): HTMLButtonElement {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(`button[aria-label="Favorite ${sector}"]`);
  }

  function loadFavorites(sectorIds: number[], order: number[] = []): void {
    http.expectOne(FAVORITES).flush({ userId: 1, market: 'US', sectorIds });
    loadOrder(order);
  }

  function loadOrder(sectorIds: number[]): void {
    http.expectOne(ORDER).flush({ userId: 1, market: 'US', sectorIds });
  }

  /** Answers the save that is under way and returns the order it sent. */
  function savedOrder(): number[] {
    const request = http.expectOne({ method: 'PUT', url: ORDER });
    request.flush(request.request.body);
    return request.request.body.sectorIds;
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

  it('opens an industry from the newest analyses of the default view, and comes back with Home', async () => {
    loadFavorites([3]);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const press = (label: string) =>
      [...page.querySelectorAll<HTMLElement>('app-sectors-landing button, app-menu-home button')]
        .find((button) => button.textContent!.includes(label))!
        .click();
    http
      .expectOne((request) => request.url === '/api/analyses/latest')
      .flush([
        {
          kind: 'INDUSTRY',
          key: '21',
          name: 'Retail banks',
          sectorId: 2,
          sectorName: 'Banking',
          provider: 'GROQ',
          generatedAt: '2026-12-20',
        },
      ]);
    await fixture.whenStable();
    fixture.detectChanges();

    press('Banking › Retail banks');
    http
      .expectOne('/api/research/sectors/2/industries?market=US')
      .flush([{ id: 21, name: 'Retail banks', description: null, builtIn: true, savedProviders: ['GROQ'] }]);
    fixture.detectChanges();
    expect(fixture.componentInstance.selected()?.name).toBe('Banking');
    expect(fixture.componentInstance.selectedIndustry()?.name).toBe('Retail banks');
    http.match((request) => request.url.includes('/analyses'));

    press('Home');
    fixture.detectChanges();
    expect(page.querySelector('app-sectors-landing')).not.toBeNull();
  });

  it('keeps the list usable and the stars off when favorites cannot be loaded', () => {
    http.expectOne(FAVORITES).flush(null, { status: 500, statusText: 'Server Error' });
    loadOrder([]);

    expect(names()).toEqual(['Aviation', 'Banking', 'Chemicals']);
    expect(star('Banking').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Favorites could not be loaded');
  });

  function handle(sector: string): HTMLButtonElement {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(`button[aria-label="Move ${sector}"]`);
  }

  function pressKey(sector: string, key: string): void {
    handle(sector).dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    fixture.detectChanges();
  }

  /** Rows 30 pixels high in the order shown, as the browser would lay them out. */
  function layOutRows(): void {
    fixture.detectChanges();
    const rows: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.sector-row'));
    for (const row of rows) {
      row.getBoundingClientRect = () => {
        const index = Array.from(fixture.nativeElement.querySelectorAll('.sector-row')).indexOf(row);
        return { top: index * 30, height: 30 } as DOMRect;
      };
    }
  }

  function pointer(type: string, clientY: number): Event {
    return new MouseEvent(type, { clientY, button: 0, cancelable: true });
  }

  it('moves a sector with the arrow keys and remembers the order', () => {
    loadFavorites([]);

    pressKey('Chemicals', 'ArrowUp');
    pressKey('Aviation', 'End');

    expect(savedOrder()).toEqual([1, 3, 2]);
    expect(savedOrder()).toEqual([3, 2, 1]);
    expect(names()).toEqual(['Chemicals', 'Banking', 'Aviation']);
    expect(fixture.nativeElement.textContent).toContain('Aviation moved to position 3 of 3.');
  });

  it('shows the saved order, favorites first', () => {
    loadFavorites([1], [3, 1, 2]);

    expect(names()).toEqual(['Aviation', 'Chemicals', 'Banking']);
  });

  it('does not rearrange before the saved order is loaded, and can load it again', () => {
    http.expectOne(FAVORITES).flush({ userId: 1, market: 'US', sectorIds: [] });
    http.expectOne(ORDER).flush(null, { status: 500, statusText: 'Server Error' });

    expect(handle('Banking').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Your sector order could not be loaded');

    press('.sector-list button', 'Try again');
    loadOrder([2]);

    expect(names()).toEqual(['Banking', 'Aviation', 'Chemicals']);
    expect(handle('Banking').disabled).toBe(false);
  });

  it('keeps the order shown when saving fails and saves it again on request', () => {
    loadFavorites([]);

    pressKey('Chemicals', 'Home');
    http.expectOne({ method: 'PUT', url: ORDER }).flush(null, { status: 500, statusText: 'Server Error' });

    expect(names()).toEqual(['Chemicals', 'Aviation', 'Banking']);
    expect(fixture.nativeElement.textContent).toContain('could not be saved');

    press('.sector-list button', 'Try again');
    expect(savedOrder()).toEqual([3, 1, 2]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('could not be saved');
  });

  it('keeps favorites and other sectors in their own groups', () => {
    loadFavorites([2, 3]);

    pressKey('Chemicals', 'Home');
    pressKey('Aviation', 'ArrowUp');

    savedOrder();
    expect(names()).toEqual(['Chemicals', 'Banking', 'Aviation']);
  });

  it('drags a sector by its handle', () => {
    loadFavorites([]);
    layOutRows();

    handle('Chemicals').dispatchEvent(pointer('pointerdown', 75));
    window.dispatchEvent(pointer('pointermove', 5));
    window.dispatchEvent(pointer('pointerup', 5));

    expect(names()).toEqual(['Chemicals', 'Aviation', 'Banking']);
    expect(savedOrder()).toEqual([3, 1, 2]);
    expect(fixture.componentInstance.selected()).toBeNull();
  });

  it('puts a dragged sector back on Escape', () => {
    loadFavorites([]);
    layOutRows();

    handle('Aviation').dispatchEvent(pointer('pointerdown', 15));
    window.dispatchEvent(pointer('pointermove', 80));
    expect(names()).toEqual(['Banking', 'Chemicals', 'Aviation']);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    window.dispatchEvent(pointer('pointermove', 80));

    expect(names()).toEqual(['Aviation', 'Banking', 'Chemicals']);
  });

  it('cannot rearrange a filtered list, and adds a sector from the button beside the filter', () => {
    loadFavorites([]);
    expect(fixture.nativeElement.querySelector('.filter-row button').getAttribute('aria-label')).toBe('Add sector');

    fixture.componentInstance.filter.set('a');
    expect(handle('Banking').disabled).toBe(true);
  });

  const INDUSTRIES = '/api/research/sectors/2/industries?market=US';
  const industry: ResearchSector = { id: 9, name: 'Digital Banks', description: null, builtIn: true, savedProviders: [] };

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

  it('opens a sector from its favorite button, and marks the button when the sector is picked on the left', () => {
    loadFavorites([2, 3]);
    fixture.detectChanges();
    const chip = (name: string) =>
      Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('.favorite-chip')).find((button) =>
        button.textContent!.includes(name),
      )!;

    chip('Banking').click();
    fixture.detectChanges();
    http.expectOne('/api/research/sectors/2/analyses?market=US').flush(emptyState(null));
    http.expectOne(INDUSTRIES).flush([industry]);
    fixture.detectChanges();

    expect(chip('Banking').getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.querySelector('.sector-pick[aria-current="true"]').textContent).toContain('Banking');
    expect(fixture.nativeElement.querySelector('.industry-list').textContent).toContain('Digital Banks');

    press('.sector-row .sector-pick', 'Chemicals');
    http.expectOne('/api/research/sectors/3/analyses?market=US').flush(emptyState(null));
    http.expectOne('/api/research/sectors/3/industries?market=US').flush([]);
    fixture.detectChanges();

    expect(chip('Chemicals').getAttribute('aria-pressed')).toBe('true');
    expect(chip('Banking').getAttribute('aria-pressed')).toBe('false');
  });

  function openBanking(): void {
    press('.sector-pick', 'Banking');
    http.expectOne('/api/research/sectors/2/analyses?market=US').flush(emptyState(null));
    http.expectOne(INDUSTRIES).flush([industry]);
    fixture.detectChanges();
  }

  it('folds the industries of the open sector away with its arrow, and opens them again', () => {
    loadFavorites([]);
    fixture.detectChanges();
    const toggle = () => fixture.nativeElement.querySelector('[data-toggle-id="2"]') as HTMLButtonElement;
    expect(toggle().getAttribute('aria-expanded')).toBe('false');

    toggle().click();
    fixture.detectChanges();
    http.expectOne('/api/research/sectors/2/analyses?market=US').flush(emptyState(null));
    http.expectOne(INDUSTRIES).flush([industry]);
    fixture.detectChanges();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.industry-list')).not.toBeNull();

    toggle().click();
    fixture.detectChanges();
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(toggle().getAttribute('aria-label')).toBe('Expand Banking');
    expect(fixture.nativeElement.querySelector('.industry-list')).toBeNull();
    expect(fixture.componentInstance.selected()?.id).toBe(2);

    toggle().click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.industry-list')).not.toBeNull();
  });

  it('asks before deleting a sector, and deletes nothing when the answer is no', () => {
    loadFavorites([]);

    press('[aria-label="Delete Banking"]', '');
    const dialog = fixture.nativeElement.querySelector('app-delete-sector-dialog') as HTMLElement;
    expect(dialog.textContent).toContain('Are you sure you want to delete');
    press('app-delete-sector-dialog .research-button', 'No, keep it');

    expect(fixture.nativeElement.querySelector('app-delete-sector-dialog')).toBeNull();
    http.expectNone((request) => request.method === 'DELETE');
    expect(names()).toEqual(['Aviation', 'Banking', 'Chemicals']);
  });

  it('deletes the sector after a yes, closes its report and remembers the market', () => {
    loadFavorites([]);
    openBanking();

    press('[aria-label="Delete Banking"]', '');
    press('app-delete-sector-dialog .primary', 'Yes, delete');
    http.expectOne({ method: 'DELETE', url: '/api/research/sectors/2?market=US' }).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(names()).toEqual(['Aviation', 'Chemicals']);
    expect(fixture.componentInstance.selected()).toBeNull();
    expect(fixture.nativeElement.querySelector('app-delete-sector-dialog')).toBeNull();
    expect(sessionStorage.getItem('folio-market:sectors')).toBe('US');
  });

  it('keeps the sector and says why when the delete is refused', () => {
    loadFavorites([]);

    press('[aria-label="Delete Chemicals"]', '');
    press('app-delete-sector-dialog .primary', 'Yes, delete');
    http
      .expectOne({ method: 'DELETE', url: '/api/research/sectors/3?market=US' })
      .flush({ detail: 'Only an admin can add or remove a sector.' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(names()).toContain('Chemicals');
    expect(fixture.nativeElement.querySelector('app-delete-sector-dialog [role="alert"]').textContent).toContain('Only an admin');
  });

  it('adds a sector to the shown market, lists it and remembers the market for the next load', () => {
    loadFavorites([]);

    fixture.componentInstance.showAdded({ id: 7, name: 'Space', description: null, builtIn: false, savedProviders: [] });
    fixture.componentInstance.filter.set('');
    fixture.detectChanges();

    expect(names()).toContain('Space');
    expect(sessionStorage.getItem('folio-market:sectors')).toBe('US');
  });

  it('starts on the market last used when the address names none', () => {
    sessionStorage.setItem('folio-market:sectors', 'INDIA');
    const second = TestBed.createComponent(SectorsComponent);
    expect(second.componentInstance.market()).toBe('INDIA');
    http.match(() => true);
  });

  it('saves the order of the favorites changed on top, leaving the other sectors where they are', () => {
    loadFavorites([1, 3]);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-favorite-id="3"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));

    expect(savedOrder()).toEqual([3, 2, 1]);
    expect(names()).toEqual(['Chemicals', 'Aviation', 'Banking']);
  });
});

describe('SectorsComponent for a normal user', () => {
  let fixture: ComponentFixture<SectorsComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    signInAs('USER');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SectorsComponent);
    fixture.detectChanges();
    http.expectOne(SECTORS).flush(sectors);
    http.expectOne(FAVORITES).flush({ userId: 1, market: 'US', sectorIds: [] });
    http.expectOne(ORDER).flush({ userId: 1, market: 'US', sectorIds: [] });
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('has no Add sector button or Add industry button, and keeps favorites and drag handles', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[aria-label="Add sector"]')).toBeNull();
    expect(page.querySelector('[aria-label^="Delete "]')).toBeNull();
    expect(page.querySelector('.sector-toggle')).not.toBeNull();
    expect(page.querySelector('.filter-row input')).not.toBeNull();
    expect(page.querySelector('.favorite-star')).not.toBeNull();
    expect(page.querySelector('.drag-handle')).not.toBeNull();
    expect(fixture.componentInstance.isAdmin()).toBe(false);

    (page.querySelector('.sector-pick') as HTMLButtonElement).click();
    http
      .match((request) => request.url.includes('/api/research/sectors/1'))
      .forEach((request) =>
        request.flush(
          request.request.url.endsWith('/industries')
            ? []
            : {
                sectorId: 1,
                sectorName: 'Aviation',
                industryId: null,
                description: null,
                market: 'US',
                analyses: [],
                pending: [],
              },
        ),
      );
    fixture.detectChanges();
    expect(page.textContent).not.toContain('Add industry');
  });
});

describe('SectorsComponent on /sectors/india', () => {
  afterEach(() => sessionStorage.clear());

  it('takes its market from the address, over the one remembered, and remembers it', () => {
    sessionStorage.clear();
    sessionStorage.setItem('folio-market:sectors', 'US');
    HTMLDialogElement.prototype.showModal = vi.fn();
    signInAs('USER');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { market: 'INDIA' } } } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SectorsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.market()).toBe('INDIA');
    expect(sessionStorage.getItem('folio-market:sectors')).toBe('INDIA');
    http.expectOne('/api/research/sectors?market=INDIA').flush([]);
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('India');
    expect(fixture.nativeElement.querySelector('[aria-label="Market"]')).toBeNull();
    http.match(() => true);
  });
});
