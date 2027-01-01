import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { stickyHeaderBottom } from '../../shared/utils/sticky-header';
import { ReportSection } from './sector-sections';

/** A section counts as being read once its start is this close to the top of the window: below the bars on top. */
const READING_LINE_PIXELS = 170;
/** How far below the header that stays on top a section may start and still count. */
const READING_ROOM_PIXELS = 20;

/**
 * Stays on top while the report scrolls: marks the section being read and jumps to the one picked. The report itself
 * is always shown in full.
 */
@Component({
  selector: 'app-sector-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Report sections">
      @for (section of sections(); track section.id) {
        <button
          type="button"
          [attr.data-section]="section.id"
          [attr.aria-current]="section.id === activeId() ? 'true' : null"
          (click)="jumpTo(section.id)"
        >
          {{ section.label }}
        </button>
      }
    </nav>
  `,
  styles: [
    `
      nav {
        display: flex;
        gap: 4px;
        padding: 8px;
        overflow-x: auto;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        background: var(--c-1e1e20f2);
        box-shadow: 0 8px 18px var(--c-0006);
      }
      button {
        flex-shrink: 0;
        min-height: 32px;
        padding: 0 12px;
        border: 0;
        border-radius: var(--radius-pill);
        background: transparent;
        color: var(--color-text-muted);
        font-size: 0.76rem;
        font-weight: 600;
      }
      button:hover {
        background: var(--c-ffffff0f);
        color: var(--color-text);
      }
      button[aria-current='true'] {
        background: var(--color-primary-solid);
        color: white;
      }
    `,
  ],
})
export class SectorMenuComponent {
  readonly sections = input.required<ReportSection[]>();
  readonly activeId = signal('');

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    const update = () => this.markSectionBeingRead();
    globalThis.addEventListener('scroll', update, { passive: true });
    inject(DestroyRef).onDestroy(() => globalThis.removeEventListener('scroll', update));
    // The sections appear after this menu, so they are looked for once the page is drawn.
    effect(() => {
      this.sections();
      afterNextRender(update, { injector: this.injector });
    });
  }

  /** Scrolls to the section and moves the keyboard focus there. */
  jumpTo(id: string): void {
    const section = document.getElementById(id);
    if (!section) {
      return;
    }
    section.setAttribute('tabindex', '-1');
    section.focus({ preventScroll: true });
    section.style.scrollMarginTop = `${this.headerBottom()}px`;
    section.scrollIntoView?.({ block: 'start' });
    this.activate(id);
  }

  /** The last section that has reached the reading line; the last of all at the end of the page. */
  markSectionBeingRead(): void {
    const present = this.sections()
      .map((section) => ({ id: section.id, element: document.getElementById(section.id) }))
      .filter((section) => section.element);
    const page = document.documentElement;
    const isAtEnd = page.scrollHeight > page.clientHeight && page.scrollTop + page.clientHeight >= page.scrollHeight - 2;
    const readingLine = Math.max(READING_LINE_PIXELS, this.headerBottom() + READING_ROOM_PIXELS);
    const reached = present.filter((section) => section.element!.getBoundingClientRect().top <= readingLine);
    const current = isAtEnd ? present.at(-1) : (reached.at(-1) ?? present[0]);
    if (current) {
      this.activate(current.id);
    }
  }

  /** The analysis header this menu belongs to stays on top, over the start of a section. */
  private headerBottom(): number {
    return stickyHeaderBottom(this.host.nativeElement.closest('.detail-header'));
  }

  private activate(id: string): void {
    if (id === this.activeId()) {
      return;
    }
    this.activeId.set(id);
    // On a narrow screen the menu scrolls sideways: keep the marked entry in view without moving the page.
    const menu = this.host.nativeElement.querySelector('nav');
    const button = this.host.nativeElement.querySelector<HTMLElement>(`[data-section="${id}"]`);
    if (menu && button) {
      menu.scrollLeft = button.offsetLeft - menu.offsetLeft - (menu.clientWidth - button.clientWidth) / 2;
    }
  }
}
