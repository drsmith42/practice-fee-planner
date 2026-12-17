export type DropPosition = 'before' | 'after';

/**
 * Moves an element from `fromIndex` to `toIndex`, returning a shallow copy of the array.
 * Out-of-bounds or no-op moves return a fresh shallow copy without mutating the source.
 */
export function reorderList<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
  const result = items.slice();
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return result;
  }
  const [moved] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, moved);
  return result;
}

/**
 * Converts a drop target index + half (`before` | `after`) into the final destination index
 * to pass to `reorderList`, accounting for index shift when moving an item downward.
 */
export function computeDropIndex(
  fromIndex: number,
  targetIndex: number,
  position: DropPosition
): number {
  let dest = position === 'before' ? targetIndex : targetIndex + 1;
  if (fromIndex < dest) {
    dest -= 1;
  }
  return dest;
}
