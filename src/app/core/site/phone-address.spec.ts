import { phoneAddress } from './phone-address';

describe('phoneAddress', () => {
  it.each([
    ['Demo-Mac', 'http://demo-mac.local:8090'],
    [' demo-mac.local ', 'http://demo-mac.local:8090'],
    ['demo-mac.local:8080', 'http://demo-mac.local:8080'],
    ['192.168.1.20', 'http://192.168.1.20:8090'],
    ['http://demo-mac.local:8090/admin/install', 'http://demo-mac.local:8090'],
    ['https://folio.example.com', 'https://folio.example.com'],
  ])('reads %s as %s', (typed, address) => expect(phoneAddress(typed)).toBe(address));

  it.each(['', '   ', 'Demo Mac', 'localhost', 'http://localhost:8090', '127.0.0.1:8090', 'http://', 'http://me:secret@demo.local'])(
    'refuses "%s"',
    (typed) => expect(phoneAddress(typed)).toBeNull(),
  );
});
