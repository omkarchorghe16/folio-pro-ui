import { forgetReturnPage, rememberAccount, rememberPage, takeReturnPage } from './return-page';

describe('the page to return to after signing in again', () => {
  beforeEach(() => sessionStorage.clear());

  it('is given once, with its tab, to the person who was there', () => {
    rememberAccount(7);
    rememberPage('/portfolio?tab=allocation');
    expect(takeReturnPage(7)).toBe('/portfolio?tab=allocation');
    expect(takeReturnPage(7)).toBeNull();
  });

  it('is not given to another person', () => {
    rememberAccount(7);
    rememberPage('/admin/users');
    expect(takeReturnPage(8)).toBeNull();
  });

  it('is given to anyone for a link that was opened without a session', () => {
    rememberPage('/stock/us/AAPL');
    expect(takeReturnPage(8)).toBe('/stock/us/AAPL');
  });

  it('is forgotten after Sign out', () => {
    rememberAccount(7);
    rememberPage('/notes');
    forgetReturnPage();
    expect(takeReturnPage(7)).toBeNull();
  });

  it.each(['/', '/login?reason=idle', '/set-password', '//elsewhere.example', 'https://elsewhere.example', undefined])(
    'is never %s',
    (url) => {
      rememberPage('/notes');
      rememberPage(url);
      expect(takeReturnPage(7)).toBe('/notes');
    },
  );
});
