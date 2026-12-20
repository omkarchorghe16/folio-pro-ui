/** An India ticker as the providers and research sites know it: without the .NS or .BO suffix. */
export function indiaApiSymbol(symbol: string): string {
  return symbol
    .trim()
    .toUpperCase()
    .replace(/\.(NS|BO)$/, '');
}
