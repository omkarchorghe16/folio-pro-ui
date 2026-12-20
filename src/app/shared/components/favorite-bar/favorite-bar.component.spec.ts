import { ComponentFixture, TestBed } from '@angular/core/testing';
import { moveKey } from '../../../shared/utils/list-order';
import { FavoriteBarComponent } from './favorite-bar.component';

describe('FavoriteBarComponent', () => {
  let fixture: ComponentFixture<FavoriteBarComponent<string>>;
  let selected: string[];
  let orders: string[][];
  let commits: number;

  const list = (id: string) => ({ id, name: `List ${id}` });
  const chips = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.favorite-chip')];
  const chip = (id: string) => chips().find((button) => button.dataset['favoriteId'] === id)!;

  beforeEach(() => {
    fixture = TestBed.createComponent(FavoriteBarComponent<string>);
    selected = [];
    orders = [];
    commits = 0;
    let favorites = ['1', '2', '3'].map(list);
    fixture.componentRef.setInput('favorites', favorites);
    fixture.componentRef.setInput('label', 'Favorite lists');
    const component = fixture.componentInstance;
    component.selected.subscribe((id) => selected.push(id));
    component.orderCommit.subscribe(() => commits++);
    // Plays the page: shows the order asked for.
    component.orderChange.subscribe((ids) => {
      orders.push(ids);
      favorites = ids.map((id) => favorites.find((watchlist) => watchlist.id === id)!);
      fixture.componentRef.setInput('favorites', favorites);
      fixture.detectChanges();
    });
    fixture.detectChanges();
    // jsdom has no layout: each chip is 100 wide, in one row, in the order shown.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const left = chips().indexOf(this as HTMLButtonElement) * 100;
      return { left, width: 100, top: 0, bottom: 30, height: 30 } as DOMRect;
    });
  });

  afterEach(() => vi.restoreAllMocks());

  function pointer(type: string, clientX: number, target: EventTarget = globalThis): void {
    const event = new MouseEvent(type, { clientX, clientY: 15, button: 0, bubbles: true });
    target.dispatchEvent(event);
  }

  it('opens a list on a click, with a small wobble of the pointer too', () => {
    pointer('pointerdown', 50, chip('1'));
    pointer('pointermove', 52);
    pointer('pointerup', 52);
    chip('1').click();

    expect(selected).toEqual(['1']);
    expect(orders).toEqual([]);
    expect(commits).toBe(0);
  });

  it('moves a dragged chip, saves once on release and does not open its list', () => {
    pointer('pointerdown', 50, chip('1'));
    pointer('pointermove', 180);
    pointer('pointermove', 280);
    pointer('pointerup', 280);
    chip('1').click();

    expect(orders.at(-1)).toEqual(moveKey(['1', '2', '3'], '1', 2));
    expect(commits).toBe(1);
    expect(selected).toEqual([]);
  });

  it('puts the chip back on Escape without saving', () => {
    pointer('pointerdown', 50, chip('1'));
    pointer('pointermove', 280);
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(orders.at(-1)).toEqual(['1', '2', '3']);
    expect(commits).toBe(0);
  });

  it('moves a chip with the arrow keys, Home and End', () => {
    chip('1').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    chip('1').dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    chip('1').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    chip('1').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));

    expect(orders).toEqual([
      ['2', '1', '3'],
      ['2', '3', '1'],
      ['1', '2', '3'],
    ]);
    expect(commits).toBe(3);
  });

  it('does not move anything while reordering is off, and shows nothing without favorites', () => {
    fixture.componentRef.setInput('canReorder', false);
    fixture.detectChanges();
    chip('1').dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    pointer('pointerdown', 50, chip('1'));
    pointer('pointermove', 280);
    pointer('pointerup', 280);
    expect(orders).toEqual([]);

    fixture.componentRef.setInput('favorites', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.favorite-strip')).toBeNull();
  });
});
