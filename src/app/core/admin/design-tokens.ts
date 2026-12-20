/** The tokens listed on Admin > Design (`styles/_tokens.scss`). Add a token there and here together; a spec checks every name is defined. */
export interface TokenGroup {
  title: string;
  tokens: { name: string; use: string }[];
}

export const COLOR_TOKENS: TokenGroup[] = [
  {
    title: 'Surfaces',
    tokens: [
      { name: '--color-bg', use: 'Page background' },
      { name: '--color-surface', use: 'Cards, panels, dialogs' },
      { name: '--color-surface-raised', use: 'Inputs, hovered rows, raised parts of a card' },
      { name: '--color-surface-sunken', use: 'Wells and code blocks' },
    ],
  },
  {
    title: 'Lines and text',
    tokens: [
      { name: '--color-border', use: 'Card and input borders, table lines' },
      { name: '--color-border-strong', use: 'Dividers that must be seen' },
      { name: '--color-text', use: 'Body text' },
      { name: '--color-text-strong', use: 'Headings and key numbers' },
      { name: '--color-text-muted', use: 'Help text, labels, captions' },
      { name: '--color-link', use: 'Links and link-like buttons' },
    ],
  },
  {
    title: 'Brand and state',
    tokens: [
      { name: '--color-primary', use: 'Main buttons, focus, selected' },
      { name: '--color-accent', use: 'Highlights, warnings, "aging"' },
      { name: '--color-positive', use: 'Gain, good: bars, dots, tones' },
      { name: '--color-positive-text', use: 'Gain, success: text on a surface' },
      { name: '--color-positive-tint', use: 'Behind a positive badge' },
      { name: '--color-negative', use: 'Loss, bad: bars, dots, tones, error text' },
      { name: '--color-danger-text', use: 'Loss and failure: numbers and text' },
      { name: '--color-negative-tint', use: 'Behind a negative badge' },
    ],
  },
  {
    title: 'Primary at a strength',
    tokens: ['a5', 'a9', 'a12', 'a14', 'a20', 'a25', 'a33', 'a40'].map((strength) => ({
      name: `--color-primary-${strength}`,
      use: `${strength.slice(1)}% of the primary colour`,
    })),
  },
];

export const TYPE_TOKENS = [
  { name: '--text-xs', use: 'Captions, badges' },
  { name: '--text-sm', use: 'Tables, help text' },
  { name: '--text-md', use: 'Body' },
  { name: '--text-lg', use: 'Card headings' },
  { name: '--text-xl', use: 'Section headings' },
  { name: '--text-2xl', use: 'Page titles' },
];

export const SPACE_TOKENS = ['--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6'];
export const RADIUS_TOKENS = [
  { name: '--radius-sm', use: 'Controls, cells' },
  { name: '--radius-md', use: 'Cards, dialogs' },
  { name: '--radius-pill', use: 'Badges, pills' },
];
