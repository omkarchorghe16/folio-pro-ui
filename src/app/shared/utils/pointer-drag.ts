/** Ends a drag: keep = true drops the item where it is, false puts it back. */
export type EndDrag = (keep: boolean) => void;

/**
 * Follows the pointer until it is released (drop) or the drag is cancelled, by Escape or by the browser.
 *
 * @param move called with the pointer's height on the page, then its distance from the left
 * @param end called once, when the drag is over
 */
export function followPointerDrag(move: (pointerY: number, pointerX: number) => void, end: EndDrag): EndDrag {
  const onMove = (moved: PointerEvent) => move(moved.clientY, moved.clientX);
  const drop = () => finish(true);
  const cancel = () => finish(false);
  const escape = (pressed: KeyboardEvent) => {
    if (pressed.key === 'Escape') {
      // The popup or menu also closes on Escape; the first press only cancels the drag.
      pressed.stopPropagation();
      cancel();
    }
  };
  const finish = (keep: boolean) => {
    globalThis.removeEventListener('pointermove', onMove);
    globalThis.removeEventListener('pointerup', drop);
    globalThis.removeEventListener('pointercancel', cancel);
    globalThis.removeEventListener('keydown', escape, true);
    end(keep);
  };
  globalThis.addEventListener('pointermove', onMove);
  globalThis.addEventListener('pointerup', drop);
  globalThis.addEventListener('pointercancel', cancel);
  globalThis.addEventListener('keydown', escape, true);
  return finish;
}
