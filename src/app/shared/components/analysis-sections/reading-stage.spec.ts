import { stageOf } from './reading-stage';

describe('stageOf', () => {
  it.each([
    ['What each product and service earns', 'business'],
    ['Business model: how money flows', 'business'],
    ['Customers & partnerships', 'business'],
    ['Earnings: actual vs expected', 'numbers'],
    ['Profitability & returns vs peers', 'numbers'],
    ['Balance sheet & cash flow health', 'numbers'],
    ['Competitors & moat', 'position'],
    ['Valuation: how is the market pricing it?', 'price'],
    ['Future growth opportunities', 'growth'],
    ['Business risks: what can go wrong?', 'risk'],
    ['The opposite side: who gains if this company fails?', 'risk'],
    ['How to own it: funds holding this stock', 'more'],
  ])('puts "%s" under %s', (title, stage) => expect(stageOf(title)).toBe(stage));
});
