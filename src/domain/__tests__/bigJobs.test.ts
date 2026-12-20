import { seedCustomers, seedJobs } from '../../data/seed';
import { canSubmitProof } from '../escrow';
import { detectKind, feeCancelNote, feeOnClose, feeReleasable, newUpfrontFee, requestExpired, ruleError, upfrontRule } from '../fees';
import { canPostUpdate, dayOf, firstDay, missedUpdates, validDays, windowForDays } from '../longJob';
import { amountToFund, canAskNextPart, canPayNextPart, creditFor, heldPart, makePlan, nextDuePart, owedPart, partFollowUp, planOptions, splitParts } from '../payPlan';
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

  it('fee refunds: all back if the artisan doesn’t reply, declines, or the customer cancels before a reply; half back once the artisan replied', () => {
    const paidAt = new Date(0).toISOString();
    const f = { ...newUpfrontFee({ type: 'booking', amount: 3001 }, 'f1')!, status: 'held' as const, paidAt };
    expect(feeOnClose(f, 'no_reply')).toEqual({ refund: 3001, kept: 0 });
    expect(feeOnClose(f, 'artisan')).toEqual({ refund: 3001, kept: 0 });
    expect(feeOnClose(f, 'customer')).toEqual({ refund: 3001, kept: 0 });
    expect(feeCancelNote({ fees: [f] }, 'Tunde')).toMatch(/hasn’t replied yet, so all ₦3,001/);
    const replied = { ...f, engagedAt: paidAt };
    const half = feeOnClose(replied, 'customer');
    expect(half.refund + half.kept).toBe(3001);
    expect(Math.abs(half.refund - half.kept)).toBeLessThanOrEqual(1);
    expect(feeOnClose(replied, 'artisan')).toEqual({ refund: 3001, kept: 0 });
    expect(feeOnClose({ ...f, status: 'released' }, 'customer')).toEqual({ refund: 0, kept: 0 });
    const note = feeCancelNote({ fees: [replied] }, 'Tunde')!;
    expect(note).toMatch(/half comes back/);
    expect(note).toMatch(/Tunde/);
    expect(note).not.toMatch(/commission|20%/);
    // An inspection fee agreed in the chat comes after a reply: half back.
    const inChat = { id: 'f2', type: 'inspection' as const, amount: 5000, status: 'held' as const };
    expect(feeOnClose(inChat, 'customer')).toEqual({ refund: 2500, kept: 2500 });
  });

  it('3 hours with no reply after paying closes the request; a reply stops the clock', () => {
    const paidAt = new Date(0).toISOString();
    const f = { ...newUpfrontFee({ type: 'booking', amount: 2000 }, 'f1')!, status: 'held' as const, paidAt };
    const j = { status: 'requested', createdAt: paidAt, acceptedAt: paidAt, fees: [f] } as never;
    expect(requestExpired(j, 2 * 3_600_000)).toBeNull();
    expect(requestExpired(j, 3 * 3_600_000 + 1)).toBe('no_reply');
    const unaccepted = { status: 'requested', createdAt: paidAt, fees: [] } as never;
    expect(requestExpired(unaccepted, 2 * 3_600_000)).toBeNull();
    expect(requestExpired(unaccepted, 3 * 3_600_000 + 1)).toBe('not_accepted');
    const replied = { status: 'requested', createdAt: paidAt, acceptedAt: paidAt, fees: [{ ...f, engagedAt: paidAt }] } as never;
    expect(requestExpired(replied, 7 * 3_600_000)).toBeNull();
    expect(requestExpired(replied, 7 * 86_400_000 + 1)).toBe('stale');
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
  it('offers full, 2 or 3 parts on every job, even a one-day job', () => {
    expect(planOptions({})).toEqual([1, 2, 3]);
    expect(planOptions({ days: 1 })).toEqual([1, 2, 3]);
    expect(planOptions({ days: 2 })).toEqual([1, 2, 3]);
    expect(planOptions({ days: 6 })).toEqual([1, 2, 3]);
  });

  it('an unpaid next part: reminders on day 1 and 3, new bookings wait from day 3, Sleek follows up on day 7', () => {
    const askedAt = new Date(0).toISOString();
    const base = { status: 'in_progress', customerId: 'c1', escrow: { state: 'held' }, payPlan: { chosenAt: askedAt, parts: [{ id: 'a', n: 1, amount: 10, status: 'held', askedAt }, { id: 'b', n: 2, amount: 10, status: 'due' }] } } as never as Job;
    expect(partFollowUp(base, DAY - 1)).toBeNull();
    expect(partFollowUp(base, DAY)).toEqual({ step: 'remind', n: 1, days: 1 });
    const once = { ...base, payPlan: { ...base.payPlan!, parts: [{ ...base.payPlan!.parts[0], reminders: 1 }, base.payPlan!.parts[1]] } } as Job;
    expect(partFollowUp(once, 2 * DAY)).toBeNull();
    expect(partFollowUp(once, 3 * DAY)).toEqual({ step: 'remind', n: 2, days: 3 });
    const twice = { ...once, payPlan: { ...once.payPlan!, parts: [{ ...once.payPlan!.parts[0], reminders: 2 }, once.payPlan!.parts[1]] } } as Job;
    expect(partFollowUp(twice, 7 * DAY)).toEqual({ step: 'followup', n: 3, days: 7 });
    expect(owedPart([base], 'c1', 2 * DAY)).toBeNull();
    expect(owedPart([base], 'c1', 3 * DAY)).toBe(base);
    expect(owedPart([base], 'someone_else', 9 * DAY)).toBeNull();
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
    expect(validDays(45)).toBeNull();
    expect(validDays(365)).toBeNull();
    expect(validDays(366)).not.toBeNull();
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

describe('Same-day jobs around a multi-day booking', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { bookingsClash, dailySlots } = require('../availability');
  const at = (d: number, h: number) => new Date(2027, 0, 4 + d, h).toISOString();
  const long = { start: at(0, 9), end: at(2, 13) }; // 3 days, 9am–1pm each day
  it('blocks only the working hours on each day', () => {
    expect(dailySlots(long, 3)).toHaveLength(3);
    expect(dailySlots(long, 3)[1]).toEqual({ start: at(1, 9), end: at(1, 13) });
  });
  it('lets the artisan take an afternoon job on day 2, but not one inside the hours', () => {
    expect(bookingsClash(long, 3, { start: at(1, 15), end: at(1, 17) }, 1)).toBe(false);
    expect(bookingsClash(long, 3, { start: at(1, 12), end: at(1, 14) }, 1)).toBe(true);
    expect(bookingsClash(long, 3, { start: at(1, 13), end: at(1, 15) }, 1)).toBe(true); // 30-minute travel gap
  });
  it('two short jobs on the same day are fine when they don’t clash', () => {
    expect(bookingsClash({ start: at(0, 9), end: at(0, 11) }, 1, { start: at(0, 12), end: at(0, 14) }, 1)).toBe(false);
  });
});

import { amountsIn, priceCheck } from '../priceGuide';

describe('Sleek price check', () => {
  const r = { low: 60_000, typical: 65_000, high: 70_000, sample: 8, scope: 'city' as const, place: 'Lagos' };
  it('flags an ask well above the usual range, never a fair one', () => {
    expect(priceCheck(r, 70_000)).toBeNull();
    expect(priceCheck(r, 75_000)).toBeNull();
    const p = priceCheck(r, 120_000)!;
    expect(p.level).toBe('well_above');
    expect(p.overPct).toBe(71);
    expect(priceCheck(r, 80_000)!.level).toBe('above');
    expect(priceCheck({ ...r, scope: 'rough' }, 90_000)).toBeNull();
  });
  it('reads naira amounts written in chat', () => {
    expect(amountsIn('I go do am for 150k')).toEqual([150_000]);
    expect(amountsIn('Total is ₦120,000 plus N5,000 transport')).toEqual([120_000, 5_000]);
    expect(amountsIn('1.2m for the whole house')).toEqual([1_200_000]);
    expect(amountsIn('200,000 naira')).toEqual([200_000]);
    expect(amountsIn('I can come at 10 tomorrow, 2 days work, call 0803')).toEqual([]);
  });
});
