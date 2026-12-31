import { relatedToAll, relatedTrades } from '../tradeSearch';

describe('related trades ("Can you also do these?")', () => {
  it('suggests close trades for what someone does', () => {
    const clean = relatedTrades('cleaner');
    expect(clean).toEqual(expect.arrayContaining(['office_cleaning', 'deep_cleaning', 'move_cleaning']));
    expect(relatedTrades('rodent_control').slice(0, 3)).toEqual(expect.arrayContaining(['fumigation', 'bed_bugs']));
    expect(relatedTrades('it_support').slice(0, 6)).toEqual(expect.arrayContaining(['computer_repair']));
    expect(relatedTrades('plumber').slice(0, 5)).toContain('blocked_drain');
  });
  it('gives 10 to 15, never the trade itself', () => {
    for (const id of ['cleaner', 'plumber', 'tailor', 'mechanic', 'chef']) {
      const r = relatedTrades(id);
      expect(r.length).toBeGreaterThanOrEqual(10);
      expect(r.length).toBeLessThanOrEqual(15);
      expect(r).not.toContain(id);
    }
  });
  it('combines suggestions for several trades and leaves out the ones they have', () => {
    const r = relatedToAll(['cleaner', 'rodent_control']);
    expect(r).not.toContain('cleaner');
    expect(r).not.toContain('rodent_control');
    expect(r).toEqual(expect.arrayContaining(['bed_bugs', 'office_cleaning']));
  });
});
