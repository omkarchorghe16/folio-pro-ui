/** The editable AI analysis prompts of folio-market-feed-svc (/api/prompts). */
export interface PromptSummary {
  key: string;
  title: string;
  description: string;
  /** Whether a prompt saved from the UI replaces the text file. */
  saved: boolean;
  updatedAt: string | null;
}

/** IN_SYNC: the text file holds the prompt in use. DIFFERENT: it does not. UNAVAILABLE: there is no file to write. */
export type PromptFileStatus = 'IN_SYNC' | 'DIFFERENT' | 'UNAVAILABLE';

export interface PromptDetail extends PromptSummary {
  content: string;
  fileStatus: PromptFileStatus;
  fileName: string | null;
  placeholders: string[];
  /** A longer prompt is not sent to Groq. */
  groqCharacterLimit: number;
}
