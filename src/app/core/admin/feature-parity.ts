/**
 * Web app features next to the iOS app's (Admin > Feature comparison), so the owner can decide what to build in iOS next.
 * Keep it in step with `docs/screens.md` here and `docs/screens.md` + `docs/roadmap.md` in folio-pro-ios: when a feature ships
 * on either side, change its row in the same commit.
 */
export type IosStatus = 'done' | 'partial' | 'none' | 'ios-only' | 'skip';

export interface ParityRow {
  feature: string;
  /** What the web app does. Empty for a feature only the iOS app has. */
  web: string;
  ios: IosStatus;
  /** What the iOS app does, or what is missing. */
  iosNote: string;
}

export interface ParityGroup {
  title: string;
  rows: ParityRow[];
}

export const IOS_STATUS_LABEL: Record<IosStatus, string> = {
  done: 'Working',
  partial: 'Partly',
  none: 'Not yet',
  'ios-only': 'iOS only',
  skip: 'Not planned',
};

/** As of 2026-12-30. */
export const FEATURE_PARITY: ParityGroup[] = [
  {
    title: 'Account and security',
    rows: [
      {
        feature: 'Sign in',
        web: 'Email and password; the admin signs in as "admin".',
        ios: 'done',
        iosNote: 'Same, with the session in the Keychain.',
      },
      {
        feature: 'Register',
        web: 'Names, email, password, country; shows the recovery code once.',
        ios: 'done',
        iosNote: 'Same; optional profile fields are left out.',
      },
      {
        feature: 'Forgot password (recovery code, no email)',
        web: 'Email plus recovery code, then a new code.',
        ios: 'done',
        iosNote: 'Same.',
      },
      {
        feature: 'Temporary password, forced change',
        web: 'After an admin gives one, only the Choose password page opens.',
        ios: 'done',
        iosNote: 'Same.',
      },
      {
        feature: 'Profile: name, email, password, recovery code',
        web: 'Edit form with the registration rules, direct email change.',
        ios: 'done',
        iosNote:
          'More, Profile: every field and the investment focus; sign-ins and recent activity. Password, recovery code and email under Account and security.',
      },
      { feature: 'Face ID lock', web: '', ios: 'ios-only', iosNote: 'Lock the app with Face ID.' },
      {
        feature: 'Settings (start page, formats, AI provider, theme, compact tables, hide amounts)',
        web: 'Saved per account.',
        ios: 'partial',
        iosNote:
          'More, Settings: market, hide amounts, formats and AI provider, saved with the account. No theme or compact tables yet; Environment is separate.',
      },
      { feature: 'Notes and to-do lists', web: 'Typed or spoken, with titles and copy.', ios: 'done', iosNote: 'More, Notes.' },
      {
        feature: 'Offline use',
        web: '',
        ios: 'ios-only',
        iosNote: 'More, Offline use: saves everything on the phone to read while the server is off.',
      },
      {
        feature: 'Home Screen widget',
        web: '',
        ios: 'ios-only',
        iosNote: 'Total and day change of each market, as of the last time the app loaded the portfolio.',
      },
      {
        feature: 'Open the app from a QR code',
        web: 'Admin, iPhone app: shows the code and how to install the app.',
        ios: 'done',
        iosNote: 'Opens when the code is scanned. Installed from the Mac (Install on iPhone.command).',
      },
      { feature: 'Download my data', web: 'A JSON file built in the browser.', ios: 'skip', iosNote: 'Left out on purpose.' },
      {
        feature: 'About, Disclaimer, Privacy, Terms',
        web: 'Pages linked from the footer and sign in.',
        ios: 'done',
        iosNote: 'More, About.',
      },
    ],
  },
  {
    title: 'Portfolio and dashboard',
    rows: [
      {
        feature: 'Dashboard overview of both markets',
        web: 'Summary cards and allocation.',
        ios: 'done',
        iosNote: 'Portfolio tab, Overview.',
      },
      { feature: 'Totals, growth chart, allocation, sector allocation', web: 'Per market.', ios: 'done', iosNote: '' },
      {
        feature: 'Rebalance, performance and risk tabs',
        web: 'Targets, limits, map, themes, gains, risk and growth.',
        ios: 'done',
        iosNote: 'Portfolio, a market, Rebalance and Returns. Targets and limits stay on the phone.',
      },
      {
        feature: 'Large, mid and small cap split',
        web: 'Per market, stocks and ETFs.',
        ios: 'done',
        iosNote: 'Portfolio, a market, Allocation.',
      },
      { feature: 'Holdings with live prices; add, edit, delete', web: 'Yes.', ios: 'done', iosNote: '' },
      {
        feature: 'Mutual funds you bought and sold',
        web: 'Lump sums, SIPs and sales with value, profit, yearly return, overlap, sold funds and patterns to learn from.',
        ios: 'partial',
        iosNote:
          'Portfolio, India, Mutual funds: buy, sell, undo, yearly return, splits, companies held twice and patterns. No card with the overlap of every two funds.',
      },
      { feature: "This month's entries and asset types", web: 'Amounts, add, rename, hide, delete.', ios: 'done', iosNote: '' },
      { feature: 'Hide amounts', web: 'A switch, and a default in Settings.', ios: 'done', iosNote: 'Eye button on Portfolio.' },
      { feature: 'Sector suggestion for a new holding', web: 'Yes.', ios: 'done', iosNote: '' },
      {
        feature: 'CSV import',
        web: 'Import entries and holdings.',
        ios: 'none',
        iosNote: 'Watchlists and ETF types import is on the phone (see those groups).',
      },
    ],
  },
  {
    title: 'Watchlists and stocks',
    rows: [
      {
        feature: 'US and India watchlists: lists first, then stocks',
        web: 'Lists, live prices, favorites first.',
        ios: 'done',
        iosNote: 'First the list names, then a list opens to its stocks.',
      },
      {
        feature: 'Add, remove, favorite stocks and lists',
        web: 'Yes.',
        ios: 'done',
        iosNote: 'Phone only: a star also in Search, the screener and on the stock page.',
      },
      { feature: 'Reorder watchlists', web: 'Drag.', ios: 'done', iosNote: 'Hold a row and drag it, or the Reorder button.' },
      {
        feature: 'Watchlist column choice',
        web: 'Pick the columns.',
        ios: 'partial',
        iosNote: 'Choose and order them (saved for the account); the phone row shows price and change only.',
      },
      { feature: 'Watchlist CSV import', web: 'Import lists from a CSV file.', ios: 'done', iosNote: 'Watchlists, More menu.' },
      {
        feature: 'Search and stock page',
        web: 'Price, ranges, figures, lists holding it, research links.',
        ios: 'done',
        iosNote: 'Search tab.',
      },
      {
        feature: 'Stock screener',
        web: 'Filters, saved screens, one Search with AI button.',
        ios: 'done',
        iosNote: 'Research, Stock screener. Phone only: filters saved under a name, and two stocks compared.',
      },
    ],
  },
  {
    title: 'Research',
    rows: [
      {
        feature: 'Sectors list',
        web: 'US and India, favorites first, descriptions.',
        ios: 'done',
        iosNote: 'Names only, with a star and a find box.',
      },
      { feature: 'Reorder sectors', web: 'Drag.', ios: 'done', iosNote: 'Hold a row and drag it, or the Reorder button.' },
      {
        feature: 'Sector, industry and stock AI analysis, Listen',
        web: 'Saved or new, with charts and a PDF.',
        ios: 'partial',
        iosNote:
          'Same reading order as the web. Charts, labelled chips and paragraphs, PDF, Listen (the word being read is marked), + to save a ticker, findings in the same colors. No adding sectors.',
      },
      {
        feature: 'ETFs',
        web: 'Types and ETFs, prices, AI analysis, add types and ETFs, notes, research links.',
        ios: 'partial',
        iosNote: 'Browse, star, sort, reorder, AI analysis. Adding, notes and links stay on the web.',
      },
      {
        feature: 'Crypto',
        web: 'Groups and coins, AI analysis.',
        ios: 'partial',
        iosNote: 'Browse, star, reorder, add groups and coins, AI analysis. Notes stay on the web.',
      },
      {
        feature: 'Mutual Funds',
        web: 'Types, categories, funds, top funds and houses, sync.',
        ios: 'partial',
        iosNote:
          'Categories, favorites, search, fund page, top lists, AI analysis, reorder categories and funds. No fund house filter in a category, no sync.',
      },
      {
        feature: 'Compare',
        web: 'Two stocks, ETFs, mutual funds or coins side by side: figures and AI analyses.',
        ios: 'done',
        iosNote: 'Under Research, in a phone layout: names stay at the top, long texts one below the other.',
      },
      {
        feature: 'IPO',
        web: 'US calendar and India lists with details and AI analysis.',
        ios: 'done',
        iosNote: 'Includes sorting and drag to reorder.',
      },
      {
        feature: 'Default pages of ETFs, Crypto, IPO and Sectors',
        web: 'Favorites, risers and fallers, IPOs coming next, latest analyses.',
        ios: 'done',
        iosNote: 'Overview, the first part of each page; the whole list is under All.',
      },
      { feature: 'Collapse sections', web: 'Yes.', ios: 'done', iosNote: '' },
    ],
  },
  {
    title: 'Admin',
    rows: [
      { feature: 'AI prompts editor, jobs and checks', web: 'Admin page.', ios: 'done', iosNote: 'More, Admin.' },
      {
        feature: 'AI daily limits',
        web: 'Admin > AI providers: requests used and the limit, per provider and model.',
        ios: 'done',
        iosNote: 'More, Admin, AI providers, with the switches of the free ones.',
      },
      {
        feature: 'Claude, the paid AI provider (admins only)',
        web: 'Admin > AI providers: switch and model (Sonnet or Haiku); a Claude button with a Paid badge on every analysis; Analyse asks Claude first.',
        ios: 'done',
        iosNote: 'More, Admin, AI providers (switch and model). Generate and Find stocks list Claude (paid) for an admin while it is on.',
      },
      {
        feature: 'Alerts for admins',
        web: 'A bell with the new ones, and Admin > Alerts.',
        ios: 'done',
        iosNote: 'More, Admin, Alerts (no bell).',
      },
      {
        feature: 'Last run of every job and check, by schedule and by hand',
        web: 'On the cards of the Admin page and on Admin > Scheduled jobs; kept in the database.',
        ios: 'none',
        iosNote: 'Job switches shows the last scheduled run only.',
      },
      { feature: 'Scheduled job switches', web: 'Admin > Scheduled jobs.', ios: 'done', iosNote: 'More, Admin, Job switches.' },
      {
        feature: 'People and recovery (unlock, temporary password, delete)',
        web: '/admin/users.',
        ios: 'done',
        iosNote: 'More, Admin, People and recovery.',
      },
      {
        feature: 'Admin accounts, sign-in activity, page access (web switches), website details',
        web: 'Own pages.',
        ios: 'done',
        iosNote: 'More, Admin (with Switch off for an admin).',
      },
      {
        feature: 'Page and website access: separate switches for iOS and Android',
        web: 'Page and website access, buttons Web, iOS and Android.',
        ios: 'partial',
        iosNote: 'Website links follow the iOS switches; pages still follow the web switches.',
      },
      { feature: 'ETF types CSV import', web: 'Admin account only.', ios: 'done', iosNote: 'ETFs, Import, admin account only.' },
      {
        feature: 'Logs, metrics, architecture, design guide, API coverage, endpoints, this comparison',
        web: 'Own pages.',
        ios: 'skip',
        iosNote: 'Developer tools, kept on the web.',
      },
    ],
  },
];
