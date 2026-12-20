/**
 * A name or sector as the analysis backend accepts it in a prompt: only the characters it allows, at most 150.
 * Null when nothing is left.
 */
export function toPromptText(value: string | number | null | undefined): string | null {
  const clean = String(value ?? '')
    .replace(/[^\p{L}\p{N} /&()+.,'%:-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean ? clean.slice(0, 150) : null;
}
