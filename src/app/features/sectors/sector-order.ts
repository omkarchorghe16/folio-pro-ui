/** In the saved order; sectors it does not name, such as new ones, follow in the order given. */
export function orderSectors<T extends { id: number }>(sectors: readonly T[], order: readonly number[]): T[] {
  const place = new Map(order.map((id, index) => [id, index]));
  const placeOf = (sector: T) => place.get(sector.id) ?? order.length;
  return [...sectors].sort((first, second) => placeOf(first) - placeOf(second));
}

/**
 * Moves one member of a group to another place within the group. The ids outside the group keep their places in the
 * full order. The place is limited to the group's ends.
 */
export function moveWithinGroup(
  order: readonly number[], group: ReadonlySet<number>, id: number, place: number,
): number[] {
  const members = order.filter((member) => group.has(member));
  if (!members.includes(id)) {
    return [...order];
  }
  const moved = members.filter((member) => member !== id);
  moved.splice(Math.max(0, Math.min(place, moved.length)), 0, id);
  let next = 0;
  return order.map((member) => (group.has(member) ? moved[next++] : member));
}
