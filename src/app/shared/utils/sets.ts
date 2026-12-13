/** The set with the value added, or removed when it is there. */
export function toggled<T>(values: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(values);
  if (!next.delete(value)) {
    next.add(value);
  }
  return next;
}

/** The set with the value in it or not. */
export function withMember<T>(values: ReadonlySet<T>, value: T, isIncluded: boolean): Set<T> {
  const next = new Set(values);
  if (isIncluded) {
    next.add(value);
  } else {
    next.delete(value);
  }
  return next;
}
