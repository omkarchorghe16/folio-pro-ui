/** The choices of the screener's drop-downs. The text of a choice is what the AI is told, so keep it plain. */
export interface ScreenerOptionGroup {
  key: 'marketCap' | 'peRatio' | 'roe' | 'debtToEquity' | 'dividendYield' | 'revenueGrowth' | 'profitMargin';
  label: string;
  options: readonly string[];
}

export const SIZE_FILTER: ScreenerOptionGroup = {
  key: 'marketCap',
  label: 'Market cap',
  options: ['Large cap', 'Mid cap', 'Small cap', 'Micro cap'],
};

/** Valuation, quality, safety, income and growth: the main fundamentals. */
export const FUNDAMENTAL_FILTERS: readonly ScreenerOptionGroup[] = [
  { key: 'peRatio', label: 'P/E ratio', options: ['Under 10', 'Under 15', 'Under 25', '25 to 40', 'Above 40'] },
  { key: 'roe', label: 'ROE', options: ['Above 10%', 'Above 15%', 'Above 20%', 'Above 25%'] },
  {
    key: 'debtToEquity',
    label: 'Debt ratio (debt to equity)',
    options: ['Under 0.1 (almost debt free)', 'Under 0.5', 'Under 1', 'Under 2'],
  },
  { key: 'dividendYield', label: 'Dividend yield', options: ['Any dividend', 'Above 1%', 'Above 2%', 'Above 4%'] },
  { key: 'revenueGrowth', label: 'Revenue growth (yearly)', options: ['Above 5%', 'Above 10%', 'Above 20%', 'Above 30%'] },
  { key: 'profitMargin', label: 'Net profit margin', options: ['Above 5%', 'Above 10%', 'Above 20%', 'Above 30%'] },
];

/** The longest text the backend takes for the search box. */
export const IDEA_MAX_LENGTH = 150;
