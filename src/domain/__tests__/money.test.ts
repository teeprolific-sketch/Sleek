import { applyCancellation, commissionFor } from '../escrow';
import { feeSplit, validateFeeAmount } from '../fees';
import { COMMISSION_FREE, crewSplit, LINE_TYPES, needsFraudReview, revenueByType, splitLine, toKobo, toNaira } from '../money';
import { validateAmount } from '../pricePool';
import type { Job } from '../types';

describe('Section 1a: Sleek earns 20% of every transaction line', () => {
  it.each(LINE_TYPES.filter((t) => !COMMISSION_FREE.has(t)))('%s: 20% to Sleek, 80% to the professional', (t) => {
    const s = splitLine(t, toKobo(10_000));
    expect(s).toMatchObject({ gross: 1_000_000, sleekCommission: 200_000, artisanShare: 800_000, rateBps: 2000, currency: 'NGN' });
  });

  it('tips are commission-free (founder decision D11)', () => {
    expect(splitLine('tip', toKobo(2_000))).toMatchObject({ sleekCommission: 0, artisanShare: 200_000, reserve: 0 });
  });

  it('commission + share always equals gross, and commission is rounded down to the kobo', () => {
    for (const gross of [0, 1, 2, 3, 4, 5, 7, 99, 101, 12_345, 999_999, 5_000_000_000, 123_456_789_01]) {
      const s = splitLine('job', gross);
      expect(s.sleekCommission + s.artisanShare).toBe(gross);
      expect(s.sleekCommission).toBe(Math.floor((gross * 2000) / 10_000));
      expect(s.artisanShare).toBeGreaterThanOrEqual(gross * 0.8);
    }
  });

  it('the guarantee reserve comes out of Sleek’s share, never the professional’s', () => {
    const s = splitLine('job', toKobo(50_000));
    expect(s.reserve).toBe(Math.floor(s.sleekCommission * 0.2));
    expect(s.artisanShare).toBe(toKobo(40_000));
  });

  it('rejects fractional kobo and bad rates', () => {
    expect(() => splitLine('job', 10.5)).toThrow();
    expect(() => splitLine('job', -1)).toThrow();
    expect(() => splitLine('job', 100, 10_001)).toThrow();
  });

  it('a configured rate replaces the default', () => {
    expect(splitLine('booking_fee', 10_000, 1500).sleekCommission).toBe(1500);
  });

  it('kobo conversion round-trips', () => {
    expect(toKobo(1234.56)).toBe(123_456);
    expect(toNaira(123_456)).toBe(1234.56);
  });
});

describe('every money path uses the split', () => {
  it('job release', () => {
    expect(commissionFor(1001, false)).toEqual({ commission: 200.2, payout: 800.8 });
  });

  it('fees, by fee type', () => {
    expect(feeSplit(1_500, 0.2, 'inspection_fee')).toEqual({ commission: 300, toArtisan: 1200 });
    expect(feeSplit(2_000, 0.2, 'tip')).toEqual({ commission: 0, toArtisan: 2000 });
  });

  it('late cancellation fee: Sleek takes 20% of the 10% that compensates the artisan', () => {
    const start = Date.UTC(2026, 11, 10, 9);
    const job = {
      id: 'j',
      status: 'funded',
      window: { start: new Date(start).toISOString(), end: new Date(start + 3_600_000).toISOString() },
      escrow: { state: 'held', amount: 20_000, fundedAt: 'x' },
      pricePool: { offers: [], locked: { amount: 20_000, lockedAt: 'x', offerId: 'o' } },
    } as unknown as Job;
    const { escrow, record } = applyCancellation(job, 'customer', 'changed plans', start - 2 * 3_600_000);
    expect(record).toMatchObject({ refundAmount: 18_000, artisanCompensation: 2_000 });
    expect(escrow).toMatchObject({ refundedToCustomer: 18_000, commission: 400, releasedToArtisan: 1_600 });
  });
});

describe('Sleek sets no prices, minimums or maximums', () => {
  it('any positive whole-naira price is accepted', () => {
    expect(validateAmount(1)).toBeNull();
    expect(validateAmount(500)).toBeNull();
    expect(validateAmount(80_000_000)).toBeNull();
    expect(validateAmount(0)).not.toBeNull();
  });

  it('any fee the professional sets is accepted, including zero where allowed', () => {
    expect(validateFeeAmount(0, true)).toBeNull();
    expect(validateFeeAmount(2_000_000)).toBeNull();
    expect(validateFeeAmount(-5)).not.toBeNull();
  });

  it('very large amounts go to a fraud check instead of being refused', () => {
    expect(needsFraudReview(80_000_000)).toBe(true);
    expect(needsFraudReview(50_000)).toBe(false);
  });
});

describe('crew split (12.34)', () => {
  it('splits the 80% by agreed shares and never loses a kobo', () => {
    const parts = crewSplit(100_001, [
      { userId: 'lead', weight: 50 },
      { userId: 'a', weight: 25 },
      { userId: 'b', weight: 25 },
    ]);
    expect(parts.reduce((t, p) => t + p.amount, 0)).toBe(100_001);
    expect(parts.map((p) => p.userId)).toEqual(['lead', 'a', 'b']);
    expect(parts[0].amount).toBe(50_001);
  });

  it('three equal shares of 100 kobo', () => {
    expect(crewSplit(100, [{ userId: 'x', weight: 1 }, { userId: 'y', weight: 1 }, { userId: 'z', weight: 1 }]).map((p) => p.amount)).toEqual([34, 33, 33]);
  });

  it('rejects empty crews and zero shares', () => {
    expect(() => crewSplit(100, [])).toThrow();
    expect(() => crewSplit(100, [{ userId: 'x', weight: 0 }])).toThrow();
  });
});

describe('revenue is Sleek’s commission, never GMV', () => {
  it('reports both, by line type', () => {
    const r = revenueByType([splitLine('job', 100_000), splitLine('booking_fee', 50_000), splitLine('tip', 20_000)]);
    expect(r.gmv).toBe(170_000);
    expect(r.revenue).toBe(30_000);
    expect(r.byType.tip).toEqual({ gross: 20_000, revenue: 0, count: 1 });
  });
});
