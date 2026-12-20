/**
 * The one rule for colouring a gain or a loss: above zero is `up` (green), below zero is `down` (red), zero or no value is
 * `neutral`. Screens use this for the class and `--color-positive-*` / `--color-negative-*` / `--color-danger-text` for the colour
 * (docs/design-system.md); the sign or an arrow is always shown too, so colour is never the only signal.
 */
export type ChangeTone = 'up' | 'down' | 'neutral';

export function changeTone(value: number | null | undefined): ChangeTone {
  return value === null || value === undefined || !Number.isFinite(value) || value === 0 ? 'neutral' : value > 0 ? 'up' : 'down';
}

/** The arrow that goes with a tone: ▲, ▼ or nothing. */
export function changeArrow(value: number | null | undefined): '▲' | '▼' | '' {
  const tone = changeTone(value);
  return tone === 'up' ? '▲' : tone === 'down' ? '▼' : '';
}
