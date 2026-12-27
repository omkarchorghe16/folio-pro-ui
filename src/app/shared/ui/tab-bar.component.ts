import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, input, output, viewChild, viewChildren } from '@angular/core';

export interface Tab {
  id: string;
  label: string;
}

/**
 * A row of tabs. The page shows the content in one element with `role="tabpanel"`, the id given as `panelId` and
 * `aria-labelledby="tab-<id of the open tab>"`. Arrow keys, Home and End move between the tabs.
 */
@Component({
  selector: 'app-tab-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #list role="tablist" class="tabs" [attr.aria-label]="label()">
      @for (tab of tabs(); track tab.id; let index = $index) {
        <button
          #button
          type="button"
          role="tab"
          [id]="'tab-' + tab.id"
          [attr.aria-selected]="tab.id === active()"
          [attr.aria-controls]="panelId()"
          [tabIndex]="tab.id === active() ? 0 : -1"
          (click)="opened.emit(tab.id)"
          (keydown)="move($event, index)"
        >
          {{ tab.label }}
        </button>
      }
    </div>
  `,
  styles: `
    .tabs {
      display: flex;
      gap: 4px;
      margin-bottom: 18px;
      overflow-x: auto;
      border-bottom: 1px solid var(--color-border);
    }
    button {
      flex: none;
      padding: 10px 14px;
      border: 0;
      border-bottom: 3px solid transparent;
      background: none;
      color: var(--color-text-muted);
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover {
      color: var(--color-text);
    }
    button[aria-selected='true'] {
      border-bottom-color: var(--color-primary);
      color: var(--color-text-strong);
    }
    button:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: -2px;
    }
  `,
})
export class TabBarComponent {
  readonly tabs = input.required<readonly Tab[]>();
  readonly active = input.required<string>();
  readonly label = input.required<string>();
  readonly panelId = input.required<string>();
  readonly opened = output<string>();

  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('button');

  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  constructor() {
    // On a phone the row scrolls sideways: bring the open tab into view, also after a refresh.
    afterRenderEffect(() => {
      const open = this.buttons()[this.tabs().findIndex(({ id }) => id === this.active())]?.nativeElement;
      const list = this.list().nativeElement;
      if (open) {
        list.scrollLeft = open.offsetLeft - list.offsetLeft - (list.clientWidth - open.offsetWidth) / 2;
      }
    });
  }

  protected move(event: KeyboardEvent, index: number): void {
    const count = this.tabs().length;
    const targets: Partial<Record<string, number>> = {
      ArrowRight: (index + 1) % count,
      ArrowLeft: (index - 1 + count) % count,
      Home: 0,
      End: count - 1,
    };
    const target = targets[event.key];
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    this.opened.emit(this.tabs()[target].id);
    this.buttons()[target].nativeElement.focus();
  }
}
