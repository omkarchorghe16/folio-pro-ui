import { LEGAL_PAGES, SITE_INFO, SiteInfo, companyRows } from './site-info';

describe('companyRows', () => {
  it('skips empty values and keeps the display order', () => {
    const info: SiteInfo = { ...SITE_INFO, company: { ...SITE_INFO.company, legalName: 'Acme', phone: ' ', email: 'a@b.c' } };
    expect(companyRows(info)).toEqual([
      { label: 'Company', value: 'Acme' },
      { label: 'Email', value: 'a@b.c' },
    ]);
  });
});

describe('LEGAL_PAGES', () => {
  it('has text for every legal page', () => {
    for (const page of LEGAL_PAGES) expect(page.text(SITE_INFO).length).toBeGreaterThan(0);
    expect(LEGAL_PAGES.map((page) => page.path)).toEqual(['/disclaimer', '/privacy', '/terms']);
  });
});
