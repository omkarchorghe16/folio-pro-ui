import { currentUserId } from './current-user';

describe('currentUserId', () => {
  afterEach(() => sessionStorage.clear());

  it('is the account id of the signed-in person, read at each call', () => {
    sessionStorage.setItem('folio-session', JSON.stringify({ accountId: 7 }));
    expect(currentUserId()).toBe(7);
    sessionStorage.setItem('folio-session', JSON.stringify({ accountId: 9 }));
    expect(currentUserId()).toBe(9);
  });

  it('is 0 when nobody is signed in or the stored session is unreadable', () => {
    expect(currentUserId()).toBe(0);
    sessionStorage.setItem('folio-session', '{not json');
    expect(currentUserId()).toBe(0);
    sessionStorage.setItem('folio-session', JSON.stringify({ accountId: -3 }));
    expect(currentUserId()).toBe(0);
  });
});
