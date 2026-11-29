/**
 * Newer Node versions define their own (disabled) `localStorage` global, which hides the test DOM's. Tests get an
 * in-memory one instead, so they behave the same on every Node version.
 */
const values = new Map<string, string>();

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    get length(): number {
      return values.size;
    },
    clear: (): void => values.clear(),
    getItem: (key: string): string | null => values.get(key) ?? null,
    key: (index: number): string | null => [...values.keys()][index] ?? null,
    removeItem: (key: string): void => {
      values.delete(key);
    },
    setItem: (key: string, value: string): void => {
      values.set(key, String(value));
    },
  } satisfies Storage,
});
