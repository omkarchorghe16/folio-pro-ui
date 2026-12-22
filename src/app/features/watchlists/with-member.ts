/** A copy of the set with the value present or absent. The page never changes a set in place, so OnPush children see the change. */
export function withMember(set: ReadonlySet<string>, value: string, present: boolean): ReadonlySet<string> {
  const next = new Set(set);
  if (present) {
    next.add(value);
  } else {
    next.delete(value);
  }
  return next;
}
