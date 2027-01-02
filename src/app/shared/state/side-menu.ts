import { Injector, afterNextRender, computed, inject, linkedSignal, signal, untracked } from '@angular/core';
import { Choice } from '../ui/choice-toggle.component';
import { CollapsedSections } from './collapsed-sections';

export type MenuList = 'favorites' | 'all';

/** How many rows an opened group shows before Show all. */
const SHORT_LIST = 10;

interface SideMenuOptions {
  /** Keeps the closed headings of one page apart from those of another. */
  name: string;
  hasLoaded: () => boolean;
  hasFavorites: () => boolean;
  /** Whether the filter leaves only the matching rows in a group; all of them show then. */
  filtersRows: boolean;
}

/**
 * The menu on the left of the Crypto, ETFs and Mutual Funds pages: Favorites or All, headings that close, groups that show ten rows
 * until Show all, and drag handles only while arranging. Make it in the page's constructor and provide CollapsedSections there.
 */
export class SideMenu {
  readonly listChoices: readonly Choice<MenuList>[] = [
    { value: 'favorites', label: 'Favorites' },
    { value: 'all', label: 'All' },
  ];
  readonly filter = signal('');
  readonly isFiltering = computed(() => !!this.filter().trim());
  /** Whether the drag handles show. */
  readonly isArranging = signal(false);
  /** Whether the open group shows all its rows. */
  readonly isFullList = signal(false);

  private readonly hasLoaded = computed(() => this.options.hasLoaded());
  /** Opens on the favorites when there are any. Decided once, when the page has loaded, so that a click on a star does not switch the list. */
  private readonly list = linkedSignal<boolean, MenuList>({
    source: this.hasLoaded,
    computation: () => (untracked(this.options.hasFavorites) ? 'favorites' : 'all'),
  });
  /** A filter always searches everything. */
  readonly shownList = computed<MenuList>(() => (this.isFiltering() ? 'all' : this.list()));

  private readonly sections = inject(CollapsedSections);
  private readonly injector = inject(Injector);

  constructor(private readonly options: SideMenuOptions) {}

  showList(list: MenuList): void {
    this.list.set(list);
    this.isArranging.set(false);
    if (list === 'favorites') {
      this.filter.set('');
    }
  }

  isSectionOpen(title: string): boolean {
    return this.isFiltering() || this.sections.isOpen(this.sectionKey(title));
  }

  toggleSection(title: string): void {
    this.sections.toggle(this.sectionKey(title));
  }

  /** Whether a group of this many rows is long enough for Show all. Arranging needs every row. */
  canShorten(count: number): boolean {
    return count > SHORT_LIST && !this.isArranging() && !(this.options.filtersRows && this.isFiltering());
  }

  rowsShown<T>(rows: T[]): T[] {
    return this.canShorten(rows.length) && !this.isFullList() ? rows.slice(0, SHORT_LIST) : rows;
  }

  /** Call when a group is opened by a click, before it opens: the clicked row stays under the pointer when a list above it closes. */
  beforeOpening(event: Event): void {
    this.isFullList.set(false);
    const row = event.currentTarget as HTMLElement;
    const menu = row.closest('nav')!;
    const placeInMenu = () => row.getBoundingClientRect().top - menu.getBoundingClientRect().top;
    const before = placeInMenu();
    afterNextRender(() => (menu.scrollTop += placeInMenu() - before), { injector: this.injector });
  }

  private sectionKey(title: string): string {
    return `${this.options.name} ${title}`;
  }
}
