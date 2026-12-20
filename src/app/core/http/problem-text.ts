/**
 * The sentence an API wrote for a person in its error body (an RFC 9457 problem: `detail`, also repeated as `message`), or
 * undefined when the body has none. Used where a status such as 429 has a fixed fallback text but the server knows more,
 * for example how many seconds to wait.
 */
export function problemText(error: unknown): string | undefined {
  const body = typeof error === 'object' && error !== null && 'error' in error ? (error as { error: unknown }).error : undefined;
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }
  const { detail, message } = body as { detail?: unknown; message?: unknown };
  // detail is the standard member; message is the same text kept for older callers and is the fallback.
  const text = typeof detail === 'string' && detail ? detail : message;
  return typeof text === 'string' && text ? text : undefined;
}
