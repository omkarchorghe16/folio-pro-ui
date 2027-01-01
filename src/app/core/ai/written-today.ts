/** True when the analysis was written on the current day of the person's own clock, the day "Last updated" shows. */
export function isWrittenToday(generatedAt: string | null | undefined, now: Date = new Date()): boolean {
  return !!generatedAt && new Date(generatedAt).toDateString() === now.toDateString();
}
