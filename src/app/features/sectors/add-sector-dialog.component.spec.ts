import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ResearchSector } from '../../core/sectors/sector-research.models';
import { SectorResearchService } from '../../core/sectors/sector-research.service';
import { AddSectorDialogComponent } from './add-sector-dialog.component';

const SECTOR: ResearchSector = { id: 4, name: 'Energy', description: null, builtIn: false, savedProviders: [] };

describe('AddSectorDialogComponent', () => {
  const createSector = vi.fn();
  const createIndustry = vi.fn();
  let fixture: ComponentFixture<AddSectorDialogComponent>;
  let component: AddSectorDialogComponent;
  let page: HTMLElement;

  beforeEach(() => {
    createSector.mockReset();
    createIndustry.mockReset();
    HTMLDialogElement.prototype.showModal = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddSectorDialogComponent],
      providers: [{ provide: SectorResearchService, useValue: { createSector, createIndustry } }],
    });
  });

  function render(sector: ResearchSector | null = null, market: 'US' | 'INDIA' = 'US'): void {
    fixture = TestBed.createComponent(AddSectorDialogComponent);
    fixture.componentRef.setInput('market', market);
    fixture.componentRef.setInput('sector', sector);
    component = fixture.componentInstance;
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const fill = (name: string, description = ''): void => {
    component.name.set(name);
    component.description.set(description);
  };
  const submit = (): Event => {
    const event = new Event('submit', { cancelable: true });
    component.save(event);
    fixture.detectChanges();
    return event;
  };

  it('opens as a modal and titles itself by what it adds', () => {
    render(null, 'INDIA');
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(page.querySelector('h2')?.textContent).toBe('Add a India sector');
    fixture.destroy();
    render(SECTOR);
    expect(page.querySelector('h2')?.textContent).toBe('Add an industry to Energy');
  });

  it('asks for a name before adding', () => {
    render();
    submit();
    expect(createSector).not.toHaveBeenCalled();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Enter a sector name');
  });

  it('adds a sector with a trimmed name and an empty description as null', () => {
    createSector.mockReturnValue(of(SECTOR));
    render();
    const added: ResearchSector[] = [];
    component.added.subscribe((sector) => added.push(sector));
    fill('  Energy  ', '   ');
    const event = submit();
    expect(event.defaultPrevented).toBe(true);
    expect(createSector).toHaveBeenCalledWith({ market: 'US', name: 'Energy', description: null });
    expect(added).toEqual([SECTOR]);
  });

  it('adds an industry to the given sector', () => {
    createIndustry.mockReturnValue(of({ id: 9, name: 'Solar' }));
    render(SECTOR);
    fill('Solar', 'Panels');
    submit();
    expect(createIndustry).toHaveBeenCalledWith(4, { market: 'US', name: 'Solar', description: 'Panels' });
    expect(createSector).not.toHaveBeenCalled();
  });

  it('shows the failure and lets the person try again', () => {
    createSector.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    render();
    fill('Energy');
    submit();
    expect(component.saving()).toBe(false);
    expect(page.querySelector('[role="alert"]')?.textContent?.trim()).not.toBe('');
  });

  it('ignores a second save while one is running', () => {
    createSector.mockReturnValue(
      new (class {
        subscribe() {
          return { unsubscribe() {} };
        }
      })(),
    );
    render();
    fill('Energy');
    submit();
    submit();
    expect(createSector).toHaveBeenCalledTimes(1);
    expect(component.saving()).toBe(true);
  });

  it('closes from Cancel and from Escape, but not while saving', () => {
    render();
    let closed = 0;
    component.closed.subscribe(() => closed++);
    page.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    [...page.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Cancel')!.click();
    expect(closed).toBe(2);
    component.saving.set(true);
    component.requestClose();
    expect(closed).toBe(2);
  });
});
