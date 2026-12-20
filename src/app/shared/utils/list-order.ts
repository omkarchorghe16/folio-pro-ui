/** Moves one key to another place in the list; the place is limited to the list's ends, an unknown key changes nothing. */
export function moveKey<T>(keys: readonly T[], key: T, place: number): T[] {
  if (!keys.includes(key)) {
    return [...keys];
  }
  const moved = keys.filter((other) => other !== key);
  moved.splice(Math.max(0, Math.min(place, moved.length)), 0, key);
  return moved;
}

/** The items in the order of the saved ids; items the ids do not name keep their relative order at the end. */
export function arrangeLike<T>(items: readonly T[], ids: readonly string[], idOf: (item: T) => string): T[] {
  const place = (item: T) => {
    const index = ids.indexOf(idOf(item));
    return index === -1 ? ids.length : index;
  };
  return [...items].sort((first, second) => place(first) - place(second));
}

/** Reorders some keys of a list among the places they already hold; the other keys stay where they are. */
export function reorderWithin<T>(keys: readonly T[], reordered: readonly T[]): T[] {
  const next = reordered[Symbol.iterator]();
  return keys.map((key) => (reordered.includes(key) ? (next.next().value as T) : key));
}

/** The place a key moves a row to, or undefined for a key that does not move it. */
export function placeForKey(key: string, place: number, length: number): number | undefined {
  return ({ ArrowUp: place - 1, ArrowDown: place + 1, Home: 0, End: length - 1 } as Record<string, number>)[key];
}
