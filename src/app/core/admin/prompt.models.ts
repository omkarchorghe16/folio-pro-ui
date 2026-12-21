/** The editable AI analysis prompts of folio-market-feed-svc (/api/prompts). */
export interface PromptSummary {
  key: string;
  title: string;
  description: string;
  /** Whether a prompt saved from the UI is in the database; otherwise the built-in default is in use. */
  saved: boolean;
  updatedAt: string | null;
}

export interface PromptDetail extends PromptSummary {
  content: string;
  placeholders: string[];
  /** A longer prompt is not sent to Groq. */
  groqCharacterLimit: number;
}
