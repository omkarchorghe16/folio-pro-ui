/** Room kept free below the header. */
const GAP_PIXELS = 12;

/**
 * Where the header of an AI analysis ends once it stands on top, from the top of the page or of the popup it scrolls in; 0 when it
 * scrolls away with the rest.
 */
export function stickyHeaderBottom(header: Element | null | undefined): number {
  const style = header ? getComputedStyle(header) : undefined;
  return header && style?.position === 'sticky' ? (parseFloat(style.top) || 0) + header.getBoundingClientRect().height + GAP_PIXELS : 0;
}
