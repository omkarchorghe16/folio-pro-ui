/** The browser suggests the page title as the file name, so it names the sector, market, provider and report date. */
export function toPdfFileName(sectorName: string, market: string, provider: string, generatedAt: string): string {
  return [sectorName, market, provider, generatedAt.slice(0, 10)]
    .map((part) => part.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, ''))
    .filter(Boolean)
    .join('_');
}

/**
 * Opens the browser's print dialog, where the report can be saved as a PDF. The print rules in src/styles/_report-print.scss leave only
 * the report on the page. The title is restored when the dialog closes.
 */
export function printAs(fileName: string): void {
  const title = document.title;
  const restore = () => {
    document.title = title;
  };
  document.title = fileName;
  globalThis.addEventListener('afterprint', restore, { once: true });
  globalThis.print();
}
