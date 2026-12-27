import { TestBed } from '@angular/core/testing';
import { currentUserId } from '../../../core/auth/current-user';
import { PortfolioGoals, typedPercent } from './portfolio-goals';

describe('PortfolioGoals', () => {
  const key = `folio.portfolio-goals.${currentUserId()}`;
  const create = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [PortfolioGoals] });
    return TestBed.inject(PortfolioGoals);
  };

  beforeEach(() => localStorage.removeItem(key));
  afterEach(() => localStorage.removeItem(key));

  it('starts without targets and keeps changes per country', () => {
    const goals = create();
    expect(goals.of('US')).toEqual({ targets: {}, maxHolding: 10, maxSector: 25 });

    goals.change('US', { targets: { LARGE: 60 } });
    goals.change('US', { maxHolding: 15 });

    expect(create().of('US')).toEqual({ targets: { LARGE: 60 }, maxHolding: 15, maxSector: 25 });
    expect(create().of('India').maxHolding).toBe(10);
  });

  it('starts again when the saved text cannot be read', () => {
    localStorage.setItem(key, '{broken');
    expect(create().of('US').maxHolding).toBe(10);
  });

  it('accepts only a percent', () => {
    expect(['60', '0', '100', '', '-1', '101', 'x'].map(typedPercent)).toEqual([60, 0, 100, null, null, null, null]);
  });
});
