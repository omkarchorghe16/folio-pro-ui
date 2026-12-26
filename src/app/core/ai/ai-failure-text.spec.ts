import { toFailureReasons, withoutProviderNames } from './ai-failure-text';

describe('AI failure text', () => {
  it('hides the service names', () => {
    expect(withoutProviderNames('Gemini reached its free limit. Groq request failed (HTTP 500)')).toBe(
      'The AI service reached its free limit. The AI service request failed (HTTP 500)',
    );
  });

  it('says each reason once', () => {
    expect(toFailureReasons(['Gemini limit reached. The saved analysis is unchanged', 'Groq limit reached'])).toEqual([
      'The AI service limit reached.',
    ]);
  });
});
