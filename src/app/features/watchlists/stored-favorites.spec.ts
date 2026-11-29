import { FAVORITE_SYMBOLS_STORAGE_KEY, clearStoredFavorites, readStoredFavorites } from './stored-favorites';

describe('stored favorites', () => {
  beforeEach(() => localStorage.clear());

  it('reads one market and forgets only that market', () => {
    localStorage.setItem(FAVORITE_SYMBOLS_STORAGE_KEY, JSON.stringify({ US: ['AAPL'], India: ['TCS'] }));

    expect(readStoredFavorites('US')).toEqual(['AAPL']);
    clearStoredFavorites('US');

    expect(readStoredFavorites('US')).toEqual([]);
    expect(readStoredFavorites('India')).toEqual(['TCS']);
    clearStoredFavorites('India');
    expect(localStorage.getItem(FAVORITE_SYMBOLS_STORAGE_KEY)).toBeNull();
  });

  it('treats an unreadable value as no favorites', () => {
    localStorage.setItem(FAVORITE_SYMBOLS_STORAGE_KEY, '{broken');
    expect(readStoredFavorites('US')).toEqual([]);
  });
});
