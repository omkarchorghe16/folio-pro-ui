import { Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, signal } from '@angular/core';
import { moveKey } from '../../../shared/utils/list-order';
import { EndDrag, followPointerDrag } from '../../../shared/utils/pointer-drag';
import { WATCHLIST_COLUMNS, WatchlistColumn, WatchlistColumnKey } from '../watchlist-columns';
import { BackdropClickDirective } from '../../../shared/directives/backdrop-click.directive';

/** The Edit columns popup: which table columns are shown and in what order. The page saves them. */
@Component({
  selector: 'app-column-editor',
  standalone: true,
  imports: [BackdropClickDirective],
  templateUrl: './column-editor.component.html',
  styles: [':host { display:contents; }'],
})
export class ColumnEditorComponent implements OnInit, OnChanges, OnDestroy {
  /** The columns shown now; the popup edits a copy. */
  @Input({ required: true }) visibleKeys: readonly WatchlistColumnKey[] = [];
  @Input() saving = false;
  /** Why the last save failed. */
  @Input() saveError = '';
  @Output() readonly save = new EventEmitter<WatchlistColumnKey[]>();
  @Output() readonly cancelled = new EventEmitter<void>();

  readonly columnGroups = [...new Set(WATCHLIST_COLUMNS.map((column) => column.group))];
  protected readonly draftColumnKeys = signal<WatchlistColumnKey[]>([]);
  protected readonly message = signal('');
  /** The selected column being dragged. */
  protected readonly draggingColumnKey = signal<WatchlistColumnKey | null>(null);
  private endColumnDrag: EndDrag | null = null;

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    this.draftColumnKeys.set([...this.visibleKeys]);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['saveError']) {
      this.message.set(this.saveError);
    }
  }

  ngOnDestroy(): void {
    this.endColumnDrag?.(false);
  }

  columnsForGroup(group: string): WatchlistColumn[] {
    return WATCHLIST_COLUMNS.filter((column) => column.group === group);
  }

  columnLabel(key: WatchlistColumnKey): string {
    return WATCHLIST_COLUMNS.find((column) => column.key === key)?.label ?? key;
  }

  selectProfileColumns(): void {
    const profileKeys = this.columnsForGroup('Profile').map((column) => column.key);
    this.draftColumnKeys.set([...this.draftColumnKeys(), ...profileKeys.filter((key) => !this.draftColumnKeys().includes(key))]);
  }

  isDraftColumnVisible(key: WatchlistColumnKey): boolean {
    return this.draftColumnKeys().includes(key);
  }

  toggleDraftColumn(key: WatchlistColumnKey, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }
    if (event.target.checked) {
      if (!this.draftColumnKeys().includes(key)) {
        this.draftColumnKeys.set([...this.draftColumnKeys(), key]);
      }
      this.message.set('');
      return;
    }
    if (this.draftColumnKeys().length === 1) {
      event.target.checked = true;
      this.message.set('Select at least one column.');
      return;
    }
    this.draftColumnKeys.set(this.draftColumnKeys().filter((draftKey) => draftKey !== key));
    this.message.set('');
  }

  /** The mouse, pen or finger drags a selected column by its handle; Escape puts it back. */
  startColumnDrag(event: PointerEvent, key: WatchlistColumnKey): void {
    if (event.button !== 0 || this.endColumnDrag) {
      return;
    }
    // Keeps the page from selecting text or scrolling under the pointer.
    event.preventDefault();
    const before = this.draftColumnKeys();
    this.draggingColumnKey.set(key);
    this.endColumnDrag = followPointerDrag(
      (pointerY) => this.dragColumnTo(key, pointerY),
      (keep) => {
        this.endColumnDrag = null;
        this.draggingColumnKey.set(null);
        if (!keep) {
          this.draftColumnKeys.set(before);
        }
      },
    );
  }

  /** Arrow keys, Home and End move the focused handle's column. */
  moveColumnWithKey(event: KeyboardEvent, key: WatchlistColumnKey): void {
    const place = this.draftColumnKeys().indexOf(key);
    const last = this.draftColumnKeys().length - 1;
    const target = {
      ArrowUp: place - 1,
      ArrowDown: place + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined || this.endColumnDrag) {
      return;
    }
    // The keys move the column instead of scrolling the list.
    event.preventDefault();
    if (target !== place && target >= 0 && target <= last) {
      this.draftColumnKeys.set(moveKey(this.draftColumnKeys(), key, target));
      // Moving the row re-creates its button, which drops the keyboard focus.
      setTimeout(() => this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-move-key="${key}"]`)?.focus());
    }
  }

  submit(): void {
    if (!this.draftColumnKeys().length) {
      this.message.set('Select at least one column before saving.');
      return;
    }
    this.save.emit([...this.draftColumnKeys()]);
  }

  /** Puts the dragged column before the first other row whose middle is below the pointer. */
  private dragColumnTo(key: WatchlistColumnKey, pointerY: number): void {
    const place = this.draftColumnKeys().filter((other) => {
      if (other === key) {
        return false;
      }
      const box = this.host.nativeElement.querySelector(`[data-column-key="${other}"]`)?.getBoundingClientRect();
      return box && box.top + box.height / 2 < pointerY;
    }).length;
    if (place !== this.draftColumnKeys().indexOf(key)) {
      this.draftColumnKeys.set(moveKey(this.draftColumnKeys(), key, place));
    }
  }
}
