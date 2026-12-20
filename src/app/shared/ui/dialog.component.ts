import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

let nextId = 0;

/**
 * A modal dialog on the native `<dialog>`: opens when created, closes on Escape or the backdrop of `dismissible`, and tells the
 * page through `closed` (the page removes it). Content goes inside; buttons go in an element with the attribute `dialog-actions`.
 * Not yet used by the other dialogs (docs/long-term-todo.md); new dialogs start here.
 */
@Component({
  selector: 'app-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="research-dialog" [attr.aria-labelledby]="titleId" (cancel)="onCancel($event)" (click)="onBackdrop($event)">
      <h2 [id]="titleId">{{ heading() }}</h2>
      <ng-content />
      <footer><ng-content select="[dialog-actions]" /></footer>
    </dialog>
  `,
})
export class DialogComponent implements AfterViewInit {
  readonly heading = input.required<string>();
  /** False while something is saving: Escape and the backdrop then do nothing. */
  readonly dismissible = input(true);
  readonly closed = output<void>();

  readonly titleId = `app-dialog-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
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
