/**
 * Static website details shown on the About and Disclaimer pages and in the footer. They are not in a database on
 * purpose: they change rarely and need a release anyway. Edit this file; an empty value is simply not shown.
 * QR codes: put the image in `public/site/` (for example `public/site/qr-android.png`) and set `qrImage` to
 * `site/qr-android.png`.
 */
export interface AppDownload {
  /** Store name shown to the visitor. */
  store: string;
  /** Store page address; empty until the app is published. */
  url: string;
  /** Path of the QR image below `public/`, or empty. */
  qrImage: string;
}

export interface SiteInfo {
  productName: string;
  tagline: string;
  about: string[];
  company: { legalName: string; phone: string; email: string; address: string; website: string; registration: string };
  apps: { android: AppDownload; ios: AppDownload };
  disclaimer: string[];
  privacy: string[];
  terms: string[];
}

export const SITE_INFO: SiteInfo = {
  productName: 'Folio Pro',
  tagline: 'Track your portfolio, research sectors and watch the markets in one place.',
  about: [
    'Folio Pro brings your portfolio, watchlists, sector research, ETFs, crypto and mutual funds together for US and India markets.',
    'Market data comes from third-party providers; AI-written analysis is a research aid, not a recommendation.',
  ],
  company: { legalName: '', phone: '', email: '', address: '', website: '', registration: '' },
  apps: {
    android: { store: 'Google Play', url: '', qrImage: '' },
    ios: { store: 'App Store', url: '', qrImage: '' },
  },
  disclaimer: [
    'Folio Pro is for information and research only. It is not investment, tax or legal advice, and it does not recommend buying or selling any security, fund or crypto asset.',
    'Prices and company data come from third-party providers and may be delayed, incomplete or wrong. AI analyses are estimates written by a model and can contain mistakes; check them against the source before acting.',
    'Investments, and crypto assets in particular, can lose value. Past performance does not predict future results. Talk to a licensed adviser before you invest.',
    'Folio Pro is not a SEBI-registered research analyst or investment adviser, and not a broker.',
  ],
  privacy: [
    'We keep the details you give when you register (name, email, country and the profile choices you make), the portfolio entries, holdings, watchlists and favorites you enter, and a record of your sign-ins (time, device and place) so you can see and end them on the Profile page.',
    'We use this only to run Folio Pro for you. We do not sell it. AI analyses are shared across users, so the text you send to a model (a ticker, sector or coin name) never includes your personal or portfolio details.',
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
export function companyRows(info: SiteInfo): { label: string; value: string }[] {
  const c = info.company;
  return [
    { label: 'Company', value: c.legalName },
    { label: 'Registration', value: c.registration },
    { label: 'Phone', value: c.phone },
    { label: 'Email', value: c.email },
    { label: 'Address', value: c.address },
    { label: 'Website', value: c.website },
  ].filter((row) => row.value.trim() !== '');
}
