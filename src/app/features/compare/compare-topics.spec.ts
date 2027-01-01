import { StockAnalysisContent } from '../../core/watchlists/stock-analysis.models';
import { EtfAnalysisContent } from '../../core/etf/etf.models';
import { etfTopics, stockTopics } from './compare-analysis';
import { factKey, periodLabel, readFigure } from './compare-labels';
import { Fact, aiFact, compareFacts, compareTopics } from './compare-topics';

const better = (label: string, left: string, right: string, rightLabel = label) =>
  sideOf(compareFacts([[aiFact(label, left)], [aiFact(rightLabel, right)]])[0].best);
const sideOf = (best: number[]) => (best.length ? ['left', 'right'][best[0]] : null);

describe('compare labels', () => {
  it('gives one key to the names AIs use for the same figure', () => {
    const same = [
      ['Market Cap', 'Market Value', 'Market Capitalization'],
      ['P/E Ratio', 'Trailing P/E', 'Price to Earnings Ratio', 'Trailing P/E Ratio'],
      ['Return on Equity', 'ROE', 'Return on Equity (ROE)'],
      ['3Y Revenue CAGR', 'Revenue Growth 3Y CAGR', '3-Year Revenue CAGR', 'Revenue Growth (3 Years)'],
      ['Debt to Equity', 'Debt to Equity Ratio', 'Debt/Equity'],
      ['Largest Fall', 'Max Drawdown', 'Maximum Drawdown'],
      ['Volatility', 'Annualized Volatility', 'Annualised Volatility'],
      ['Net Margin', 'Net Profit Margin'],
      ['EV/EBITDA', 'EV / EBITDA', 'EV to EBITDA'],
    ];
    for (const names of same) {
      expect(new Set(names.map(factKey)).size, names.join(', ')).toBe(1);
    }
  });

  it('keeps different figures and different periods apart', () => {
    expect(factKey('Forward P/E')).not.toBe(factKey('Trailing P/E'));
    expect(factKey('Max Drawdown (3Y)')).not.toBe(factKey('Max Drawdown (5Y)'));
    expect(factKey('Revenue CAGR')).not.toBe(factKey('Revenue Growth'));
    expect(factKey('Revenue')).not.toBe(factKey('Revenue Growth'));
    expect(factKey('EBITDA Margin')).not.toBe(factKey('Operating Margin'));
  });

  it('spells periods one way and keeps yearly figures apart from totals', () => {
    expect(['1Y', '1-Year', '1 Year', '1‑Year'].map(periodLabel)).toEqual(Array(4).fill('1 year'));
    expect(periodLabel('6M')).toBe('6 months');
    expect(periodLabel('3Y (Ann.)')).toBe('3 years a year');
    expect(periodLabel('Since IPO')).toBe('Since IPO');
  });

  it('reads one plain number and nothing it is unsure of', () => {
    expect(readFigure('18.5%')).toEqual({ value: 18.5, isPercent: true });
    expect(readFigure('-3.5%')).toEqual({ value: -3.5, isPercent: true });
    expect(readFigure('10-12%')).toBeNull();
    expect(readFigure('₹1,150 Cr')).toBeNull();
    expect(readFigure('—')).toBeNull();
  });
});

describe('comparing two sides', () => {
  it('marks the better side only where there is a clear one', () => {
    expect(better('Expense Ratio', '0.09%', '0.19%')).toBe('left');
    expect(better('Return on Equity', '12%', '19.5%', 'ROE')).toBe('right');
    expect(better('Largest Fall', '18%', '-28.5%')).toBe('left');
    expect(better('P/E Ratio', '12', '40')).toBeNull();
    expect(better('ROE', '15%', '15%')).toBeNull();
    // Unlike units, and a debt ratio that is negative because the equity is.
    expect(better('Debt to Equity', '35%', '0.35')).toBeNull();
    expect(better('Debt to Equity', '-2', '0.35')).toBeNull();
  });

  it('lists shared figures first, the rest beside nothing, and names unlike years', () => {
    const rows = compareFacts([[aiFact('Beta', '1.1'), aiFact('Revenue (FY25)', '₹10 Cr')], [aiFact('Revenue (FY24)', '₹8 Cr')]]);
    expect(rows.map((row) => [row.label, row.cells[0]?.value, row.cells[1]?.value])).toEqual([
      ['Revenue (FY25)', '₹10 Cr', '₹8 Cr'],
      ['Beta', '1.1', undefined],
    ]);
    expect(rows[0].cells[1]?.note).toBe('Revenue (FY24)');
  });

  it('finds the best of four, also when two share it or one has no figure', () => {
    const cost = (...values: string[]) => compareFacts(values.map((value) => (value ? [aiFact('Expense Ratio', value)] : [])))[0].best;
    expect(cost('0.2%', '0.09%', '0.3%', '0.1%')).toEqual([1]);
    expect(cost('0.09%', '', '0.09%', '0.3%')).toEqual([0, 2]);
    expect(cost('0.09%', '0.3%', 'varies')).toEqual([]);
  });

  it('keeps both of two figures of one side that have the same key', () => {
    expect(compareFacts([[aiFact('Revenue (FY25)', '10'), aiFact('Revenue (FY24)', '8')], []])).toHaveLength(2);
  });

  it('leaves out a topic that neither side has anything on', () => {
    const fact: Fact = { key: 'a', label: 'A', value: '1' };
    const rows = compareTopics([
      [
        { id: 'one', title: 'One', facts: [fact] },
        { id: 'two', title: 'Two', texts: [] },
      ],
      [
        { id: 'one', title: 'One' },
        { id: 'two', title: 'Two' },
      ],
    ]);
    expect(rows.map((row) => row.id)).toEqual(['one']);
  });

  it('lines up two stock analyses, their verdicts and returns', () => {
    const content = (risk: 'LOW' | 'HIGH', period: string, percent: number): StockAnalysisContent => ({
      summary: 'What it does.',
      business: null,
      keyFacts: [],
      segments: [],
      performance: { asOf: null, returns: [{ period, percent }], risk: [], notes: null },
      strengths: [],
      weaknesses: [],
      drivers: [],
      risks: [],
      peers: [],
      valuation: null,
      outlook: null,
      verdict: {
        attractiveness: 'HIGH',
        riskLevel: risk,
        valuation: 'FAIR',
        opportunity: 'LOW',
        researchFurther: [],
        watch: [],
        reasoning: null,
      },
      notes: null,
      sections: [{ title: 'Business risks', text: 'One supplier.', bullets: [], columns: [], rows: [] }],
    });
    const rows = compareTopics([stockTopics(content('LOW', '1Y', 12), 'US'), stockTopics(content('HIGH', '1 Year', 30), 'US')]);
    expect(rows.map((row) => row.id)).toEqual(['summary', 'verdict', 'performance', 'more-risk']);
    expect(rows[1].facts.map((row) => [row.label, sideOf(row.best)])).toEqual([
      ['Attractiveness', null],
      ['Risk', 'left'],
      ['Valuation', null],
      ['Opportunity', null],
    ]);
    expect(rows[2].facts[0]).toMatchObject({ label: 'Return, 1 year', best: [1] });

    const long = compareTopics([stockTopics(content('LOW', '3Y', 12), 'US'), stockTopics(content('LOW', '3Y', 30), 'US')]);
    expect(long[2].facts[0].best).toEqual([]);
  });
});

describe('the topics of a saved analysis', () => {
  const nothing = { summary: 'S', keyFacts: [], performance: null, drivers: [], risks: [], verdict: null, notes: 'Check the filing.' };

  it('keep all that the page of a stock shows: size and niche of a peer, the order book in its currency, the closing notes', () => {
    const topics = stockTopics(
      {
        ...nothing,
        business: null,
        segments: [],
        strengths: [],
        weaknesses: [],
        valuation: null,
        outlook: null,
        peers: [{ name: 'Rival', symbol: 'RVL', scale: 'SMALL', marketCap: '₹900 Cr', niche: 'Radar', peRatio: '20', comparison: null }],
        orderBook: {
          amount: 74000,
          asOf: '2026',
          history: [{ period: '2025', amount: 71000 }],
          yearsOfRevenue: null,
          percentOfMarketValue: null,
          note: '',
        },
      },
      'India',
    );
    const topic = (id: string) => topics.find((one) => one.id === id);
    expect(topic('peers')?.points?.[0].about).toBe('Small · ₹900 Cr · Radar');
    expect(topic('order-book')?.facts?.map(({ label, value }) => [label, value])).toEqual([
      ['Order book', '₹74,000 Cr'],
      ['Order book, 2025', '₹71,000 Cr'],
    ]);
    expect(topic('notes')?.texts).toEqual(['Check the filing.']);
  });

  it('keep the table of stocks of an ETF', () => {
    const stocks = [{ name: 'Chip Makers', symbol: 'CHIP', capSize: 'LARGE', weightPercent: 5 }];
    const content = { ...nothing, objective: null, holdings: [], sectors: [], alternatives: [], suitability: null, taxation: null, stocks };
    const rows = compareTopics([etfTopics(content as unknown as EtfAnalysisContent), []]);
    expect(rows.find(({ id }) => id === 'stocks')).toMatchObject({ hasDetails: true, sides: [{ stocks }, null] });
  });
});
