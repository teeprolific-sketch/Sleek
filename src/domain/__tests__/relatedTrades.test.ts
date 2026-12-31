import { CATEGORIES } from '../../data/categories';
import { TRADE_FAMILIES } from '../../data/tradeFamilies';
import { relatedToAll, relatedTrades } from '../tradeSearch';

describe('related trades ("Can you also do these?")', () => {
  it('suggests close trades for what someone does', () => {
    expect(relatedTrades('cleaner')).toEqual(expect.arrayContaining(['office_cleaning', 'deep_cleaning', 'move_cleaning']));
    expect(relatedTrades('rodent_control').slice(0, 3)).toEqual(expect.arrayContaining(['fumigation', 'bed_bugs']));
    expect(relatedTrades('it_support').slice(0, 4)).toEqual(expect.arrayContaining(['computer_repair', 'network_tech']));
    expect(relatedTrades('plumber').slice(0, 5)).toContain('blocked_drain');
    expect(relatedTrades('mechanic')).toEqual(expect.arrayContaining(['brakes', 'auto_electrician']));
  });
  it('never pads the list with loose fits', () => {
    const rodent = relatedTrades('rodent_control');
    for (const loose of ['nanny', 'caregiver', 'gardener', 'laundry']) expect(rodent).not.toContain(loose);
    expect(relatedTrades('makeup')).not.toContain('panel_beater');
    expect(relatedTrades('dj')).not.toContain('school_run');
    expect(relatedTrades('cleaner')).not.toContain('fire_safety');
  });
  it('gives at most 15, never the trade itself', () => {
    for (const c of CATEGORIES) {
      const r = relatedTrades(c.id);
      expect(r.length).toBeLessThanOrEqual(15);
      expect(r).not.toContain(c.id);
    }
  });
  it('every family uses real trades, and every trade is in a family', () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    expect(TRADE_FAMILIES.flat().filter((x) => !ids.has(x))).toEqual([]);
    const inFamily = new Set(TRADE_FAMILIES.flat());
    expect(CATEGORIES.filter((c) => !inFamily.has(c.id)).map((c) => c.id)).toEqual([]);
  });
  it('combines suggestions for several trades and leaves out the ones they have', () => {
    const r = relatedToAll(['cleaner', 'rodent_control']);
    expect(r).not.toContain('cleaner');
    expect(r).not.toContain('rodent_control');
    expect(r).toEqual(expect.arrayContaining(['bed_bugs', 'office_cleaning']));
  });
});
