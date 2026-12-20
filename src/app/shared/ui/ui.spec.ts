import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BadgeComponent } from './badge.component';
import { CardComponent } from './card.component';
import { DataTableComponent } from './data-table.component';
import { DialogComponent } from './dialog.component';
import { EmptyStateComponent } from './empty-state.component';
import { ErrorBannerComponent } from './error-banner.component';

@Component({
  standalone: true,
  imports: [BadgeComponent, CardComponent, DataTableComponent, DialogComponent, EmptyStateComponent, ErrorBannerComponent],
  template: `
    <app-error-banner [message]="error()" />
    <app-badge tone="positive">Fresh</app-badge>
    <app-empty-state title="No sectors yet" hint="Add one to start."><button>Add</button></app-empty-state>
    <app-card heading="Totals"><p>inside</p></app-card>
    <app-data-table caption="Things" [columns]="columns" [rows]="rows" />
    <app-data-table caption="None" [columns]="columns" [rows]="[]" emptyText="Nothing here." />
    <app-dialog heading="Sure?" [dismissible]="dismissible()" (closed)="closes = closes + 1"
      ><p>Text</p>
      <footer><button>OK</button></footer></app-dialog
    >
  `,
})
class HostComponent {
  error = signal('It failed.');
  dismissible = signal(true);
  closes = 0;
  columns = [
    { key: 'name', label: 'Name' },
    { key: 'n', label: 'Count', numeric: true },
  ];
  rows = [
    { name: 'A', n: 1 },
    { name: 'B', n: 22 },
  ];
}

describe('shared ui components', () => {
  let show: ReturnType<typeof vi.fn<() => void>>;
  beforeEach(() => {
    show = vi.fn<() => void>();
    HTMLDialogElement.prototype.showModal = show;
  });

  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('shows an error as an alert and nothing when the message is empty', () => {
    const { fixture, page } = render();
    expect(page.querySelector('p.error-banner')!.getAttribute('role')).toBe('alert');
    fixture.componentInstance.error.set('');
    fixture.detectChanges();
    expect(page.querySelector('app-error-banner')!.textContent!.trim()).toBe('');
  });

  it('renders the badge tone, the empty state, the card heading and projected content', () => {
    const { page } = render();
    expect(page.querySelector('.app-badge')!.getAttribute('data-tone')).toBe('positive');
    expect(page.querySelector('app-empty-state')!.textContent).toContain('No sectors yet');
    expect(page.querySelector('app-empty-state')!.textContent).toContain('Add one to start.');
    expect(page.querySelector('app-empty-state button')).not.toBeNull();
    expect(page.querySelector('app-card h3')!.textContent).toBe('Totals');
    expect(page.querySelector('app-card p')!.textContent).toBe('inside');
  });

  it('draws the table with the first column as the row header, and a message when empty', () => {
    const { page } = render();
    const tables = page.querySelectorAll('app-data-table');
    expect([...tables[0].querySelectorAll('tbody th')].map((cell) => cell.textContent)).toEqual(['A', 'B']);
    expect(tables[0].querySelectorAll('td.numeric').length).toBe(2);
    expect(tables[0].querySelector('caption')!.textContent!.trim()).toBe('Things');
    expect(tables[1].textContent).toContain('Nothing here.');
  });

  it('opens modally, names itself by its heading and closes on cancel unless it is not dismissible', () => {
    const { fixture, page } = render();
    expect(show).toHaveBeenCalledTimes(1);
    const dialog = page.querySelector('dialog')!;
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('h2')!.id);
    expect(dialog.querySelector('footer button')!.textContent).toBe('OK');
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.closes).toBe(1);
    dialog.click();
    expect(fixture.componentInstance.closes).toBe(2);
    fixture.componentInstance.dismissible.set(false);
    fixture.detectChanges();
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(fixture.componentInstance.closes).toBe(2);
  });
});
