import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { CompareKind, ComparePick, CompareSourceService } from './compare-source.service';

const DEBOUNCE_MILLISECONDS = 250;

/** The search box of one side: type, then pick from the list with the mouse, or the arrow keys and Enter. */
@Component({
  selector: 'app-compare-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [for]="id() + '-input'">{{ label() }}</label>
    <input
      type="text"
      role="combobox"
      aria-autocomplete="list"
      autocomplete="off"
      spellcheck="false"
      [id]="id() + '-input'"
      [placeholder]="placeholder()"
      [attr.aria-controls]="id() + '-list'"
      [attr.aria-expanded]="open() && !!matches()?.length"
      [attr.aria-activedescendant]="open() && matches()?.length ? id() + '-' + active() : null"
      [value]="query()"
      (input)="type($any($event.target).value)"
      (keydown)="keydown($event)"
      (focus)="open.set(true)"
      (blur)="open.set(false)"
    />
    @if (open() && query().trim()) {
      <div class="results">
        <ul role="listbox" [id]="id() + '-list'" [attr.aria-label]="'Matches: ' + label()">
          @for (match of matches() ?? []; track match.id; let index = $index) {
            <!-- mousedown, so the choice is made before the input loses focus. -->
            <li
              role="option"
              [id]="id() + '-' + index"
              [attr.aria-selected]="index === active()"
              (mousedown)="$event.preventDefault(); choose(match)"
              (mouseenter)="active.set(index)"
            >
              @if (match.ticker) {
                <strong>{{ match.ticker }}</strong>
              }
              <span>{{ match.name }}</span>
            </li>
          }
        </ul>
        @if (failed()) {
          <p role="alert">The list could not be searched. Type again to retry.</p>
        } @else if (!matches()) {
          <p role="status">Searching…</p>
        } @else if (!matches()!.length) {
          <p role="status">
            No match for “{{ query() }}”. Only {{ allowed() }} are listed here.{{
              kind() === 'crypto' ? ' Add the coin on the Crypto page first.' : ''
            }}
          </p>
        }
      </div>
    }
  `,
  styleUrl: './compare-picker.component.scss',
})
export class ComparePickerComponent {
  /** Unique on the page; the ids of the input and its list start with it. */
  readonly id = input.required<string>();
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly kind = input.required<CompareKind>();
  readonly market = input.required<WatchlistMarket>();
  /** What can be found here, such as "India stocks". */
  readonly allowed = input.required<string>();
  /** What the other sides show: it is not offered here. */
  readonly takenIds = input<readonly string[]>([]);
  readonly picked = output<ComparePick>();

  readonly query = signal('');
  /** Null while searching. */
  readonly matches = signal<ComparePick[] | null>(null);
  readonly failed = signal(false);
  readonly active = signal(0);
  readonly open = signal(false);

  private readonly source = inject(CompareSourceService);
  private readonly queries$ = new Subject<string>();

  constructor() {
    this.queries$
      .pipe(
        debounceTime(DEBOUNCE_MILLISECONDS),
        switchMap((query) =>
          query
            ? this.source.search(this.kind(), this.market(), query).pipe(
                map((found): ComparePick[] | null => found.filter((match) => !this.takenIds().includes(match.id))),
                catchError(() => of(null)),
              )
            : of([]),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((matches) => {
        this.failed.set(!matches);
        this.matches.set(matches);
        this.active.set(0);
      });
  }

  type(query: string): void {
    this.query.set(query);
    this.open.set(true);
    // Matches of the earlier text must not be picked with Enter.
    this.matches.set(null);
    this.failed.set(false);
    this.queries$.next(query.trim());
  }

  keydown(event: KeyboardEvent): void {
    const matches = this.matches() ?? [];
    if (event.key === 'Escape') {
      this.open.set(false);
    } else if (matches.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      this.open.set(true);
      this.active.update((index) => (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
    } else if (event.key === 'Enter' && this.open() && matches.length) {
      event.preventDefault();
      this.choose(matches[this.active()]);
    }
  }

  choose(match: ComparePick): void {
    this.open.set(false);
    this.query.set('');
    this.matches.set(null);
    this.queries$.next('');
    this.picked.emit(match);
  }
}
