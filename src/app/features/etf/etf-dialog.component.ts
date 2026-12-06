import { TitleCasePipe } from '@angular/common';
import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild,
} from '@angular/core';
import { EtfGroup, EtfGroupKind, EtfMarket } from '../../core/models/etf.models';
import { apiErrorMessage } from '../../core/services/api-error';
import { EtfCatalogService } from '../../core/services/etf-catalog.service';
import { KIND_LABELS } from './etf-view';

/** What the dialog adds: an ETF, or a group of the given kind. */
export type EtfDialogMode = 'ETF' | EtfGroupKind;

/** Adds an ETF to the market, or a type or a sector. Shared by all users. */
@Component({
  selector: 'app-etf-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="research-dialog" aria-labelledby="etf-dialog-title" (cancel)="requestClose($event)">
      <h2 id="etf-dialog-title">{{ title() }}</h2>
      <form (submit)="save($event)" novalidate>
        @if (mode() === 'ETF') {
          <label>Symbol
            <input type="text" name="symbol" maxlength="30" autocomplete="off" [value]="symbol()"
              (input)="symbol.set(textOf($event))">
          </label>
          <label>Name (optional)
            <input type="text" name="name" maxlength="200" autocomplete="off" [value]="name()" (input)="name.set(textOf($event))">
          </label>
          <label>Notes (optional)
            <input type="text" name="notes" maxlength="1000" autocomplete="off" [value]="notes()" (input)="notes.set(textOf($event))">
          </label>
          <fieldset class="etf-group-choice">
            <legend>Put it in</legend>
            @for (group of groups(); track group.id) {
              <label class="etf-group-option">
                <input type="checkbox" [checked]="chosen().has(group.id)" (change)="toggle(group.id)">
                {{ group.name }} <small>{{ kindLabel(group.kind) }}</small>
              </label>
            } @empty {
              <p class="research-note">There is no type or sector yet. Add one first.</p>
            }
          </fieldset>
        } @else {
          <label>{{ kindWord() | titlecase }} name
            <input type="text" name="name" maxlength="100" autocomplete="off" [value]="name()" (input)="name.set(textOf($event))">
          </label>
          <label>Short description (optional)
            <input type="text" name="description" maxlength="500" autocomplete="off" [value]="notes()"
              (input)="notes.set(textOf($event))">
          </label>
        }
        @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
        <footer>
          <button type="button" class="research-button" (click)="requestClose()">Cancel</button>
          <button type="submit" class="research-button primary" [disabled]="saving()">{{ saving() ? 'Adding…' : 'Add' }}</button>
        </footer>
      </form>
    </dialog>
  `,
  imports: [TitleCasePipe],
})
export class EtfDialogComponent implements AfterViewInit {
  readonly market = input.required<EtfMarket>();
  readonly mode = input.required<EtfDialogMode>();
  /** The groups an ETF can be put in. */
  readonly groups = input<readonly EtfGroup[]>([]);
  /** A group to tick at first, when the dialog is opened from that group. */
  readonly presetGroupId = input<number | null>(null);
  readonly closed = output<void>();
  readonly added = output<void>();

  readonly symbol = signal('');
  readonly name = signal('');
  /** The notes of an ETF, or the description of a group. */
  readonly notes = signal('');
  readonly error = signal('');
  readonly saving = signal(false);
  private readonly picked = signal<ReadonlySet<number> | null>(null);
  readonly chosen = computed(() => this.picked() ?? new Set(this.presetGroupId() === null ? [] : [this.presetGroupId()!]));

  readonly kindWord = computed(() => (this.mode() === 'ETF' ? '' : KIND_LABELS[this.mode() as EtfGroupKind].one));
  readonly title = computed(() => this.mode() === 'ETF'
    ? `Add an ETF to ${this.market() === 'India' ? 'India' : 'the US'}`
    : `Add ${this.market() === 'India' ? 'an India' : 'a US'} ${this.kindWord()}`);

  private readonly etfCatalogService = inject(EtfCatalogService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal?.();
  }

  textOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  kindLabel(kind: EtfGroupKind): string {
    return KIND_LABELS[kind].one;
  }

  toggle(groupId: number): void {
    const next = new Set(this.chosen());
    if (!next.delete(groupId)) {
      next.add(groupId);
    }
    this.picked.set(next);
  }

  save(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    const mode = this.mode();
    const name = this.name().trim();
    const text = this.notes().trim() || null;
    if (mode === 'ETF') {
      const symbol = this.symbol().trim();
      if (!/^[A-Za-z0-9.&$-]{1,30}$/.test(symbol)) {
        this.error.set('Enter the ETF symbol: letters, digits and . - & $ only.');
        return;
      }
      if (!this.chosen().size) {
        this.error.set('Pick at least one type or sector to put the ETF in.');
        return;
      }
      this.run(this.etfCatalogService.addEtf(this.market(), {
        symbol, name: name || null, notes: text, categoryIds: [...this.chosen()],
      }), 'The ETF could not be added.');
      return;
    }
    if (!name) {
      this.error.set(`Enter a ${KIND_LABELS[mode].one} name.`);
      return;
    }
    this.run(this.etfCatalogService.addGroup(this.market(), { kind: mode, name, description: text }),
      `The ${KIND_LABELS[mode].one} could not be added.`);
  }

  requestClose(event?: Event): void {
    event?.preventDefault();
    if (!this.saving()) {
      this.closed.emit();
    }
  }

  private run(request: { subscribe: (observer: { next: () => void; error: (error: unknown) => void }) => unknown },
    failure: string): void {
    this.error.set('');
    this.saving.set(true);
    request.subscribe({
      next: () => this.added.emit(),
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error, failure));
      },
    });
  }
}
