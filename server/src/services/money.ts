/**
 * Money v2 (Section 1a): every transaction line is split on the server, from config,
 * and written to `ledger_lines` in kobo. Never from client input.
 */
import type { PoolClient } from 'pg';
import { DEFAULT_COMMISSION_BPS, DEFAULT_RESERVE_BPS, revenueByType, splitLine, toKobo, toNaira, validateRateBps, type LineSplit, type LineType } from '../../../src/domain/money';
import type { Session } from '../auth';
import type { Deps } from '../context';
import { badRequest, forbidden } from '../errors';
import { newId } from '../ids';
import { audit } from '../repo';

export interface MoneyConfig {
  commissionBps: number;
  reserveBps: number;
}

async function setting(deps: Deps, key: string, fallback: number, c?: PoolClient): Promise<number> {
  const [row] = await deps.db.query<{ value: unknown }>('SELECT value FROM config_settings WHERE key = $1', [key], c);
  const n = Number(row?.value);
  return row && Number.isFinite(n) ? n : fallback;
}

export async function moneyConfig(deps: Deps, c?: PoolClient): Promise<MoneyConfig> {
  return { commissionBps: await setting(deps, 'commission_bps', DEFAULT_COMMISSION_BPS, c), reserveBps: await setting(deps, 'guarantee_reserve_bps', DEFAULT_RESERVE_BPS, c) };
}

/** Commission as a fraction, for the naira-based job documents. */
export async function commissionRate(deps: Deps, c?: PoolClient): Promise<number> {
  return (await moneyConfig(deps, c)).commissionBps / 10_000;
}

/** The split a line would have, without writing it (for money that is still held). */
export async function previewLine(deps: Deps, c: PoolClient, lineType: LineType, grossNaira: number): Promise<LineSplit | null> {
  if (!(grossNaira > 0)) return null;
  const cfg = await moneyConfig(deps, c);
  return splitLine(lineType, toKobo(grossNaira), cfg.commissionBps, cfg.reserveBps);
}

/** Write one transaction line. Idempotent per (source, line type, payee). */
export async function recordLine(
  deps: Deps,
  c: PoolClient,
  line: { sourceType: 'job' | 'order'; sourceId: string; lineType: LineType; grossNaira: number; payeeId: string },
): Promise<LineSplit | null> {
  if (!(line.grossNaira > 0)) return null;
  const cfg = await moneyConfig(deps, c);
  const s = splitLine(line.lineType, toKobo(line.grossNaira), cfg.commissionBps, cfg.reserveBps);
  await deps.db.query(
    `INSERT INTO ledger_lines (id, source_type, source_id, line_type, payee_id, currency, gross, sleek_commission, artisan_share, reserve, rate_bps)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (source_type, source_id, line_type, payee_id) DO NOTHING`,
    [newId('ll'), line.sourceType, line.sourceId, s.lineType, line.payeeId, s.currency, s.gross, s.sleekCommission, s.artisanShare, s.reserve, s.rateBps],
    c,
  );
  return s;
}

/** Admin: Sleek's revenue (its commission) by transaction type, with GMV beside it, never added to it. */
export async function revenueReport(deps: Deps, s: Session, from?: string, to?: string) {
  if (s.role !== 'admin') throw forbidden();
  const rows = await deps.db.query<{ line_type: LineType; gross: string; sleek_commission: string; reserve: string }>(
    `SELECT line_type, gross, sleek_commission, reserve FROM ledger_lines
     WHERE ($1::timestamptz IS NULL OR created_at >= $1) AND ($2::timestamptz IS NULL OR created_at < $2)`,
    [from ?? null, to ?? null],
  );
  const r = revenueByType(rows.map((x) => ({ lineType: x.line_type, gross: Number(x.gross), sleekCommission: Number(x.sleek_commission) })));
  const reserve = rows.reduce((t, x) => t + Number(x.reserve), 0);
  const naira = (k: number) => toNaira(k);
  return {
    currency: 'NGN',
    gmvNaira: naira(r.gmv),
    revenueNaira: naira(r.revenue),
    guaranteeReserveNaira: naira(reserve),
    byType: Object.fromEntries(Object.entries(r.byType).map(([k, v]) => [k, { count: v!.count, grossNaira: naira(v!.gross), revenueNaira: naira(v!.revenue) }])),
  };
}

/** Admin: change the commission or reserve rate. Versioned, with history and a mandatory reason. */
export async function setRate(deps: Deps, s: Session, key: 'commission_bps' | 'guarantee_reserve_bps', bps: number, reason: string) {
  if (s.role !== 'admin') throw forbidden();
  const err = validateRateBps(bps);
  if (err) throw badRequest(err);
  if (!reason.trim()) throw badRequest('Give a reason for the change.');
  return deps.db.tx(async (c) => {
    const [row] = await deps.db.query<{ version: number }>(
      `INSERT INTO config_settings (key, value, version, updated_by, updated_at) VALUES ($1, $2, 1, $3, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, version = config_settings.version + 1, updated_by = EXCLUDED.updated_by, updated_at = now()
       RETURNING version`,
      [key, JSON.stringify(bps), s.userId],
      c,
    );
    await deps.db.query('INSERT INTO config_history (key, value, version, updated_by, reason) VALUES ($1, $2, $3, $4, $5)', [key, JSON.stringify(bps), row.version, s.userId, reason.trim()], c);
    await audit(deps, s.userId, 'config.set', key, { bps, reason: reason.trim(), version: row.version }, c);
    return { key, bps, version: row.version };
  });
}

/** Admin: list feature flags. */
export async function listFlags(deps: Deps, s: Session) {
  if (s.role !== 'admin') throw forbidden();
  return deps.db.query<{ key: string; enabled: boolean }>('SELECT key, enabled FROM feature_flags ORDER BY key');
}
