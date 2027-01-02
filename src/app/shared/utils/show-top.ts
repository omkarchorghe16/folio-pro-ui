/**
 * After scrolling down a long report, the next one picked would open in its middle, without its name in sight:
 * brings its top back into view. At once, not with the page's smooth scrolling: the new content arrives meanwhile, changes the
 * height of the page and stops a running scroll, which then ends in the middle.
 */
export function showTop(element: HTMLElement | undefined): void {
  if (element && element.getBoundingClientRect().top < 0) {
    element.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}
