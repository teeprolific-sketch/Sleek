import { CATEGORIES } from '../../data/categories';
import { tradeInfo } from '../../data/tradeInfo';
import { detectNeed } from '../voiceIntent';
import { bestTrade, findTrades, stem } from '../tradeSearch';

describe('Trade descriptions and plain-language search', () => {
  it('every trade has a short description', () => {
    for (const c of CATEGORIES) {
      const info = tradeInfo(c.id);
      expect(info?.description.length).toBeGreaterThan(5);
      expect(info!.description.length).toBeLessThan(110);
    }
  });

  it('stems everyday word forms', () => {
    expect(stem('repairing')).toBe('repair');
    expect(stem('tvs')).toBe('tv');
    expect(stem('batteries')).toBe('battery');
  });

  it.each([
    ['someone that does repairing of TVs', 'tv_tech'],
    ['stage setup for my event', 'stage_lighting'],
    ['who can braid my hair', 'braider'],
    ['I need a person to cook egusi soup', 'local_dishes'],
    ['canopies and chairs for party', 'event_rentals'],
    ['repair laptop', 'computer_repair'],
    ['rats in my kitchen', 'rodent_control'],
    ['build a website for my business', 'web_developer'],
  ])('“%s” → %s', (q, id) => {
    expect(bestTrade(q)).toBe(id);
  });

  it('Go Live understands plain descriptions too', () => {
    const n = detectNeed('I need someone that does repairing of TVs');
    expect(n.categoryId).toBe('tv_tech');
    expect(n.confidence).toBeGreaterThan(0.5);
  });

  it('returns nothing for words that fit no trade', () => {
    expect(findTrades('the of and please')).toEqual([]);
  });
});
