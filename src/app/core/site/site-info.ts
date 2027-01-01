import { SiteSettings } from './site-settings.service';

/**
 * Static website text shown on the About, Disclaimer, Privacy and Terms pages and in the footer. It is not in a database
 * on purpose: it changes rarely and wants a review. The company contact details and the app store links are different:
 * the admin edits them on the Admin > Website details page (folio-accounts-api), so they are not here.
 */
export interface SiteInfo {
  productName: string;
  tagline: string;
  about: string[];
  disclaimer: string[];
  privacy: string[];
  terms: string[];
}

/** One reason to use the product: shown on the sign in page and on the About page. */
export interface BrandPoint {
  icon: 'ai' | 'fundamentals' | 'long-term' | 'shield';
  title: string;
  text: string;
}

/**
 * What Folio Pro is for, in one place: the sign in page (left side) and the About page both read it, so the two never
 * disagree. Keep every claim true of the app today (AI analysis, fundamentals, long-term tracking); a feature that is
 * only planned belongs in docs/long-term-todo.md, not here.
 */
export const BRAND = {
  headline: 'AI research for long-term investors.',
  intro:
    'Understand a stock, ETF or sector before you buy it. Folio Pro reads the fundamentals, explains them in plain words, and keeps your long-term portfolio beside the research.',
  points: [
    {
      icon: 'ai',
      title: 'AI analysis in plain words',
      text: 'Gemini, with Groq as a backup, writes an analysis of every stock, ETF, sector, fund and coin. It is saved, so you read it once and come back to it.',
    },
    {
      icon: 'fundamentals',
      title: 'Fundamentals first',
      text: 'Screen by P/E, ROE, debt, dividend yield, growth and margins, then read what the numbers mean for that business.',
    },
    {
      icon: 'long-term',
      title: 'Built for the long term',
      text: 'Monthly portfolio value, sector allocation and watchlists for the US and India. No day-trading ticker, no noise.',
    },
    {
      icon: 'shield',
      title: 'A research aid, not advice',
      text: 'Folio Pro explains and you decide. Analyses are written by AI and can be wrong, so check them against the source.',
    },
  ] as BrandPoint[],
} as const;

export const SITE_INFO: SiteInfo = {
  productName: 'Folio Pro',
  tagline: 'AI research for long-term investors in stocks and ETFs, US and India.',
  about: [
    'Folio Pro is a research workspace for people who invest for years, not days.',
    'Beside the research there is a portfolio dashboard, watchlists, sector research, ETFs, crypto and mutual funds, so what you learn and what you own stay in one place.',
    'Market data comes from third-party providers; AI-written analysis is a research aid, not a recommendation.',
  ],
  disclaimer: [
    'Folio Pro is for information and research only. It is not investment, tax or legal advice, and it does not recommend buying or selling any security, fund or crypto asset.',
    'Prices and company data come from third-party providers and may be delayed, incomplete or wrong. AI analyses are estimates written by a model and can contain mistakes; check them against the source before acting.',
    'Investments, and crypto assets in particular, can lose value. Past performance does not predict future results. Talk to a licensed adviser before you invest.',
    'Folio Pro is not a SEBI-registered research analyst or investment adviser, and not a broker.',
  ],
  privacy: [
    'We keep the details you give when you register (name, email, country and the profile choices you make), the portfolio entries, holdings, watchlists and favorites you enter, and a record of your sign-ins (time, device and place) so you can see and end them on the Profile page.',
    'We use this only to run Folio Pro for you. We do not sell it. AI analyses are shared across users, so the text you send to a model (a ticker, sector or coin name) never includes your personal or portfolio details.',
    "The one exception starts only when you choose it: Import from a file on the Portfolio page sends your broker's file to an AI provider (Google Gemini, or Groq for a short text) to read the holdings. We first take out the names, account numbers, PAN, email addresses and phone numbers that we recognise. A picture or a scanned PDF is sent as it is. We do not keep the file, and save only the list you confirm.",
    'Passwords are stored only as a one-way hash. You can change your password and end other sign-ins on the Profile page.',
    'To ask for a copy or the deletion of your data, use the contact details on the About page.',
  ],
  terms: [
    'By creating an account you agree to use Folio Pro lawfully, to keep your password private and to give correct details.',
    'You are responsible for what you do with the information shown. Read the disclaimer: nothing here is advice, and data can be delayed or wrong.',
    'We may change, pause or remove a page or feature, and may end an account that is misused. We provide the service as is, without a promise that it is always available or error free.',
    'These terms may change; using Folio Pro after a change means you accept it.',
  ],
};

export type LegalKey = 'disclaimer' | 'privacy' | 'terms';

/** The legal pages in footer order: route, title and text. */
export const LEGAL_PAGES: { key: LegalKey; path: string; title: string; text: (info: SiteInfo) => string[] }[] = [
  { key: 'disclaimer', path: '/disclaimer', title: 'Disclaimer', text: (info) => info.disclaimer },
  { key: 'privacy', path: '/privacy', title: 'Privacy policy', text: (info) => info.privacy },
  { key: 'terms', path: '/terms', title: 'Terms of use', text: (info) => info.terms },
];

/** The company details that have a value, as label and text pairs, in display order. */
export function companyRows(settings: SiteSettings): { label: string; value: string }[] {
  return [
    { label: 'Company', value: settings.legalName },
    { label: 'Registration', value: settings.registration },
    { label: 'Phone', value: settings.phone },
    { label: 'Email', value: settings.email },
    { label: 'Address', value: settings.address },
    { label: 'Website', value: settings.website },
  ].filter((row) => row.value.trim() !== '');
}

/** The app downloads that have a store link, in display order. */
export function appDownloads(settings: SiteSettings): { store: string; url: string }[] {
  return [
    { store: 'Google Play', url: settings.androidUrl },
    { store: 'App Store', url: settings.iosUrl },
  ].filter((app) => app.url.trim() !== '');
}
