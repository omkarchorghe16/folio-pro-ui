import { AssetRow, retypedHeldTypes } from './portfolio-entry-rows';

function row(code: string, invested: string, value: string): AssetRow {
  return { code, name: code, savedName: code, hidden: false, savedHidden: false, deleted: false, invested, value, subs: [] };
}

describe('retypedHeldTypes', () => {
  it('lists Stocks and ETFs whose amounts changed, not cleared or rewritten ones', () => {
    const loaded = [row('STOCKS', '100', '200'), row('ETFS', '5', '6'), row('CASH', '1', '1')];

    expect(retypedHeldTypes([row('STOCKS', '100.00', '200'), row('ETFS', '', ''), row('CASH', '2', '2')], loaded)).toEqual([]);
    expect(retypedHeldTypes([row('STOCKS', '100', '250'), row('ETFS', '5', '6')], loaded)).toEqual(['STOCKS']);
    expect(retypedHeldTypes([row('MUTUAL_FUNDS', '5', '6')], loaded)).toEqual(['MUTUAL_FUNDS']);
  });
});
