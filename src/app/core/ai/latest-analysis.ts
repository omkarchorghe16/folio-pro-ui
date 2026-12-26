/**
 * The one analysis of a subject to show, whichever AI wrote it: the one being written now, else the newest saved one (a
 * subject saved before only one was kept can still have two).
 */
export function latestAnalysis<T extends { generatedAt?: string | null }>(analyses: readonly T[] | undefined): T | undefined {
  return analyses?.find((analysis) => !analysis.generatedAt) ?? [...(analyses ?? [])].sort((a, b) => time(b) - time(a))[0];
}

function time(analysis: { generatedAt?: string | null }): number {
  return new Date(analysis.generatedAt ?? 0).getTime();
}
