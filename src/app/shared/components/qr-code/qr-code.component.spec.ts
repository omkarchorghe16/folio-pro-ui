import { libraryOf } from './qr-code.component';

describe('libraryOf', () => {
  const library = { toDataURL: () => 'data:' };

  it('finds the functions of a library in the production build (default only) and in ng serve (by name)', () => {
    expect(libraryOf<typeof library>({ default: library } as unknown as typeof library).toDataURL()).toBe('data:');
    expect(libraryOf<typeof library>(library).toDataURL()).toBe('data:');
  });
});
