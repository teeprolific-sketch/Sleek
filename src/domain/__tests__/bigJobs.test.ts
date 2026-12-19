import { seedCustomers, seedJobs } from '../../data/seed';
import { canSubmitProof } from '../escrow';
import { detectKind, feeReleasable, newUpfrontFee, ruleError, upfrontRule } from '../fees';
import { canPostUpdate, dayOf, firstDay, missedUpdates, validDays, windowForDays } from '../longJob';
import { amountToFund, canAskNextPart, canPayNextPart, creditFor, heldPart, makePlan, nextDuePart, planOptions, splitParts } from '../payPlan';
import { emptyPool } from '../pricePool';
import type { Job, JobFee } from '../types';

const DAY = 86_400_000;
const reno = () => seedJobs(seedCustomers()[0]).jobs.find((j) => j.id === 'job_demo_reno')!;

describe('Fees before work, set by the artisan per kind of request', () => {
  const artisan = { fees: { plumber: { booking: 0, byKind: { repair: { type: 'inspection' as const, amount: 5000, credit: true }, install: { type: 'booking' as const, amount: 2000 }, advice: { type: 'none' as const, amount: 0 } } } } };

  it('guesses the kind of request from what the customer says', () => {
    expect(detectKind('My kitchen tap is leaking')).toBe('repair');
    expect(detectKind('Install a new water heater')).toBe('install');
    expect(detectKind('Renovate the whole flat')).toBe('project');
    expect(detectKind('I need advice on a bathroom layout')).toBe('advice');
  });

  it('picks the artisan’s fee for that kind, or nothing', () => {
    expect(upfrontRule(artisan, 'plumber', 'repair')).toEqual({ type: 'inspection', amount: 5000, credit: true });
    expect(upfrontRule(artisan, 'plumber', 'install')?.type).toBe('booking');
    expect(upfrontRule(artisan, 'plumber', 'advice')).toBeNull();
    expect(upfrontRule(artisan, 'plumber', 'project')).toBeNull();
    // Old accounts with a plain booking fee keep working.
    expect(upfrontRule({ fees: { plumber: { booking: 1500 } } }, 'plumber', 'repair')).toEqual({ type: 'booking', amount: 1500 });
  });

  it('keeps fees within Sleek’s limits', () => {
    expect(ruleError({ type: 'inspection', amount: 5000 })).toBeNull();
    expect(ruleError({ type: 'booking', amount: 200 })).not.toBeNull();
    expect(ruleError({ type: 'booking', amount: 50_000 })).toMatch(/up to/);
    expect(ruleError({ type: 'booking', amount: 50_000 }, { booking: 60_000 })).toBeNull();
  });

  it('an upfront inspection is paid before anything and released once done or once the price is agreed', () => {
    const f = { ...newUpfrontFee({ type: 'inspection', amount: 5000, credit: true }, 'f1')!, status: 'held' as const };
    expect(f.upfront).toBe(true);
    expect(feeReleasable(f, 'engaged')).toBe(false);
    expect(feeReleasable(f, 'price_agreed')).toBe(true);
    expect(feeReleasable(f, 'done')).toBe(true);
  });

  it('a fee that counts towards the job comes off what the customer pays', () => {
    const fee: JobFee = { id: 'f', type: 'inspection', amount: 5000, status: 'released', pool: emptyPool(), upfront: true, credit: true };
    const job = { fees: [fee], pricePool: { offers: [], locked: { amount: 50_000, lockedAt: 'x', offerId: 'o' } } };
    expect(creditFor(job)).toBe(5000);
    expect(amountToFund(job)).toBe(45_000);
    expect(amountToFund({ ...job, fees: [{ ...fee, credit: false }] })).toBe(50_000);
  });
});

describe('Pay in parts (big jobs)', () => {
  it('offers 2 and 3 parts above Sleek’s limits', () => {
    expect(planOptions(100_000)).toEqual([1]);
    expect(planOptions(200_000)).toEqual([1, 2]);
    expect(planOptions(2_000_000)).toEqual([1, 2, 3]);
    expect(planOptions(200_000, { twoFrom: 300_000, threeFrom: 600_000 })).toEqual([1]);
  });

  it('splits to the naira with nothing lost', () => {
    for (const t of [1_975_000, 333_333, 150_001]) {
      for (const n of [2, 3] as const) expect(splitParts(t, n).reduce((a, b) => a + b, 0)).toBe(t);
    }
    expect(splitParts(1_000_000, 3)).toEqual([400_000, 300_000, 300_000]);
    const plan = makePlan(500_000, 2, (() => { let i = 0; return () => `p${i++}`; })(), 'now');
    expect(plan.parts.map((p) => p.status)).toEqual(['due', 'due']);
  });

  it('runs stage by stage: ask, approve and pay, then the final proof', () => {
    const j = reno();
    expect(heldPart(j)?.n).toBe(2);
    expect(nextDuePart(j)?.n).toBe(3);
    // Stage 2 is done and part 3 was asked for: the customer can pay, the artisan can’t ask again.
    expect(canPayNextPart(j)).toBe(true);
    expect(canAskNextPart(j)).toBe(false);
    // Final proof only once every part is paid.
    expect(canSubmitProof(j)).toBe(false);
    const allPaid: Job = { ...j, payPlan: { ...j.payPlan!, parts: j.payPlan!.parts.map((p) => (p.n === 3 ? { ...p, status: 'held' } : p.n === 2 ? { ...p, status: 'released' } : p)) } };
    expect(canSubmitProof(allPaid)).toBe(true);
    // Before asking, the artisan can ask and the customer can’t pay yet.
    const notAsked: Job = { ...j, payPlan: { ...j.payPlan!, parts: j.payPlan!.parts.map((p) => (p.n === 2 ? { ...p, askedAt: undefined } : p)) } };
    expect(canAskNextPart(notAsked)).toBe(true);
    expect(canPayNextPart(notAsked)).toBe(false);
  });

  it('the demo renovation adds up: ₦2m minus the ₦25k consultation', () => {
    const j = reno();
    expect(j.payPlan!.parts.reduce((t, p) => t + p.amount, 0)).toBe(1_975_000);
    expect(amountToFund(j)).toBe(1_975_000);
  });
});

describe('Long jobs (several days)', () => {
  const start = new Date('2026-12-14T08:00:00Z');
  const first = { start: start.toISOString(), end: new Date(start.getTime() + 9 * 3_600_000).toISOString() };

  it('blocks every working day and can be undone', () => {
    const w = windowForDays(first, 6);
    expect(new Date(w.end).getTime() - new Date(first.end).getTime()).toBe(5 * DAY);
    expect(firstDay(w, 6)).toEqual(first);
    expect(windowForDays(first, 1)).toEqual(first);
  });

  it('limits the number of days', () => {
    expect(validDays(7)).toBeNull();
    expect(validDays(0)).not.toBeNull();
    expect(validDays(45)).not.toBeNull();
  });

  it('one update a day, and shows days without one', () => {
    const job = { status: 'in_progress' as const, days: 6, startedAt: start.toISOString(), window: windowForDays(first, 6), dayUpdates: [{ id: 'u1', day: 1, at: 'x', note: 'Done' }] };
    const day3 = start.getTime() + 2 * DAY + 3_600_000;
    expect(dayOf(job, day3)).toBe(3);
    expect(dayOf(job, start.getTime() + 20 * DAY)).toBe(6);
    expect(canPostUpdate(job, day3).ok).toBe(true);
    expect(canPostUpdate(job, start.getTime() + 3_600_000).ok).toBe(false);
    expect(missedUpdates(job, day3)).toEqual([2]);
  });
});
