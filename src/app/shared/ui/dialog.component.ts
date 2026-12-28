import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EnvironmentInjector,
  OnDestroy,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

let nextId = 0;

/**
 * A modal dialog on the native `<dialog>`: opens when created, closes on Escape or the backdrop of `dismissible`, and tells the
 * page through `closed` (the page removes it). Content goes inside, with its own `<footer>` of buttons (inside a `<form>` when it has one).
 */
@Component({
  selector: 'app-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -- A click on the backdrop is a mouse shortcut; the keyboard closes the dialog with Escape (the native cancel event) or its buttons. -->
    <dialog
      #dialog
      class="research-dialog"
      [class.wide]="size() === 'wide'"
      [attr.aria-labelledby]="titleId"
      (cancel)="onCancel($event)"
      (click)="onBackdrop($event)"
    >
      <h2 [id]="titleId">{{ heading() }}</h2>
      <ng-content />
    </dialog>
  `,
  styles: `
    dialog.wide {
      width: min(900px, 94vw);
      max-height: 92vh;
    }
  `,
})
export class DialogComponent implements AfterViewInit, OnDestroy {
  readonly heading = input.required<string>();
  /** False while something is saving: Escape and the backdrop then do nothing. */
  readonly dismissible = input(true);
  /** `wide` for dialogs that hold a large text box or a table. */
  readonly size = input<'normal' | 'wide'>('normal');
  readonly closed = output<void>();

  readonly titleId = `app-dialog-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  private readonly injector = inject(EnvironmentInjector);
  /** What had the keyboard focus before the dialog opened. */
  private opener: Element | null = null;

  ngAfterViewInit(): void {
    this.opener = document.activeElement;
    this.dialog().nativeElement.showModal?.(); // the optional call is for jsdom, which has no showModal
  }

  /** The page removes the dialog instead of closing it, so the browser does not give the focus back by itself. */
  ngOnDestroy(): void {
    const opener = this.opener;
    afterNextRender(
      () => {
        if (opener instanceof HTMLElement && opener.isConnected && (!document.activeElement || document.activeElement === document.body)) {
          opener.focus({ preventScroll: true });
        }
      },
      { injector: this.injector },
    );
  }

  onCancel(event: Event): void {
    event.preventDefault();
    this.requestClose();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.requestClose();
    }
  }

  requestClose(): void {
    if (this.dismissible()) {
      this.closed.emit();
    }
  }
}
