import { LEGAL_PAGES, SITE_INFO, appDownloads, companyRows } from './site-info';
import { EMPTY_SITE_SETTINGS } from './site-settings.service';

describe('companyRows', () => {
  it('skips empty values and keeps the display order', () => {
    const settings = { ...EMPTY_SITE_SETTINGS, legalName: 'Acme', phone: ' ', email: 'a@b.c' };
    expect(companyRows(settings)).toEqual([
      { label: 'Company', value: 'Acme' },
      { label: 'Email', value: 'a@b.c' },
    ]);
  });
});

describe('appDownloads', () => {
  it('lists only the stores that have a link', () => {
    expect(appDownloads(EMPTY_SITE_SETTINGS)).toEqual([]);
    expect(appDownloads({ ...EMPTY_SITE_SETTINGS, iosUrl: 'https://apps.apple.com/app/x' })).toEqual([
      { store: 'App Store', url: 'https://apps.apple.com/app/x' },
    ]);
  });
});

describe('LEGAL_PAGES', () => {
  it('has text for every legal page', () => {
    for (const page of LEGAL_PAGES) expect(page.text(SITE_INFO).length).toBeGreaterThan(0);
    expect(LEGAL_PAGES.map((page) => page.path)).toEqual(['/disclaimer', '/privacy', '/terms']);
  });
});
