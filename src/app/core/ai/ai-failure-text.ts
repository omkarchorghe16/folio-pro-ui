/** The backend's reason without the AI services' names, which people who only read analyses do not choose. */
export function withoutProviderNames(reason: string): string {
  return reason.replace(/\b(Gemini|Groq|Claude)\b/g, 'the AI service').replace(/(^|\. )the AI/g, '$1The AI');
}

/** Each different reason once, as a sentence; that the saved analysis is unchanged is said once by the page. */
export function toFailureReasons(messages: readonly string[]): string[] {
  const reasons = messages.map((message) => withoutProviderNames(message.replace(/\. The saved analysis is unchanged$/, '')));
  return [...new Set(reasons)].map((reason) => (reason.endsWith('.') ? reason : `${reason}.`));
}
