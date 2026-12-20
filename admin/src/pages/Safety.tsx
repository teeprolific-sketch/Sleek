import React from 'react';
import { DOOR_CODE_TRIES } from '../../../src/domain/arrival';
import type { Job } from '../../../src/domain/types';
import { useStore } from '../../../src/store';
import { naira } from '../../../src/utils/format';
import { requestRefund, runOp } from '../ops';
import { Badge, Btn, done, Drawer, Empty, Gate, KV, Panel, ReasonModal, when } from '../ui';

const name = (s: ReturnType<typeof useStore.getState>, id: string) => s.customers.find((c) => c.id === id)?.name ?? s.artisans.find((a) => a.id === id)?.businessName ?? s.artisans.find((a) => a.id === id)?.name ?? id;

export function Safety() {
  const s = useStore();
  const alerts = s.safetyAlerts.filter((a) => a.kind !== 'shared_with_contact');
  const [open, setOpen] = React.useState<string | null>(null);
  const openJob = s.jobs.find((j) => j.id === open);
  return (
    <>
    <Panel pad={false} title="Safety alerts" right={<span className="small muted">SOS, “I feel unsafe” and failed arrival checks, 24/7</span>}>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>From</th>
              <th>Report</th>
              <th>Received</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={a.id}>
                <td>
                  <div className="cellname">{name(s, a.userId)}</div>
                  <div className="tiny muted">
                    {a.role}
                    {a.jobId ? ` · job ${a.jobId.slice(-6).toUpperCase()}` : ''}
                  </div>
                </td>
                <td className="small">
                  <Badge tone={a.kind === 'sos' || a.kind === 'arrival_check' ? 'bad' : 'warn'}>{a.kind === 'sos' ? 'SOS' : a.kind === 'arrival_check' ? 'Arrival check' : a.kind.replace(/_/g, ' ')}</Badge> {a.note}
                </td>
                <td className="small muted">{when(a.at)}</td>
                <td>
                  <Badge tone={a.status === 'resolved' ? 'good' : a.status === 'acknowledged' ? 'info' : 'bad'}>{a.status}</Badge>
                </td>
                <td>
                  <Gate perm="safety.manage" quiet>
                    <div className="row">
                      {a.kind === 'arrival_check' && a.jobId ? (
                        <Btn sm kind={a.status === 'resolved' ? 'ghost' : 'primary'} onClick={() => setOpen(a.jobId!)}>
                          {a.status === 'resolved' ? 'View' : 'Handle'}
                        </Btn>
                      ) : null}
                      {a.status === 'open' ? (
                        <Btn sm onClick={() => done(runOp('safety.status', { alertId: a.id, status: 'acknowledged' }), 'Acknowledged. The user was told.')}>
                          Acknowledge
                        </Btn>
                      ) : null}
                      {a.status !== 'resolved' ? (
                        <Btn sm kind="ghost" onClick={() => done(runOp('safety.status', { alertId: a.id, status: 'resolved' }), 'Resolved')}>
                          Resolve
                        </Btn>
                      ) : null}
                    </div>
                  </Gate>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!alerts.length ? <Empty>No safety alerts.</Empty> : null}
      </div>
    </Panel>
    {openJob ? <ArrivalDrawer job={openJob} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

const LOCK_REASON = { codes: `${DOOR_CODE_TRIES} wrong door codes`, face: 'Selfie didn’t match the verified ID (twice)', not_them: 'Customer said it’s not the artisan in the app' };

/**
 * A failed arrival check: support calls both sides, compares the selfie with the verified
 * ID photo, then lets the job start, sends a new door code, or stops the job and refunds.
 */
function ArrivalDrawer({ job, onClose }: { job: Job; onClose: () => void }) {
  const s = useStore();
  const [ask, setAsk] = React.useState<null | 'let_start' | 'new_code' | 'refund'>(null);
  const a = job.arrival;
  const cu = s.customers.find((c) => c.id === job.customerId);
  const ar = s.artisans.find((x) => x.id === job.artisanId);
  const w = ar?.workers.find((x) => x.id === job.workerId);
  const pending = !!a?.lockedAt && !a.clearedAt && job.status === 'funded';
  return (
    <Drawer title={`Arrival check · ${job.title}`} sub={`Job ${job.id.slice(-6).toUpperCase()}`} onClose={onClose}>
      {pending ? <div className="err" style={{ marginBottom: 12 }}>Start blocked: {a?.lockReason ? LOCK_REASON[a.lockReason] : 'arrival check failed'}. Call both sides now.</div> : null}
      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        {a?.selfie ? (
          <figure style={{ margin: 0 }}>
            <img src={a.selfie.uri} alt="Selfie at the door" style={{ width: 120, height: 150, objectFit: 'cover', borderRadius: 8, border: a.selfie.passed ? '1px solid #CBD5E1' : '2px solid #DC2626' }} />
            <figcaption className="tiny muted">At the door · {Math.round(a.selfie.score * 100)}% match</figcaption>
          </figure>
        ) : null}
      </div>
      <KV
        rows={[
          ['Customer', `${cu?.name ?? '—'} · ${cu?.phone ?? ''}`],
          ['Coming', `${w ? `${w.name} (worker of ${ar?.businessName ?? ar?.name})` : ar?.businessName ?? ar?.name ?? '—'} · ${ar?.phone ?? ''}`],
          ['Meeting them', a?.meet === 'someone' && a.contact ? `${a.contact.name} · ${a.contact.phone}` : a?.meet === 'remote' ? 'Nobody (customer approves from their phone)' : 'The customer'],
          ['Address', `${job.address.line1}, ${job.address.area}, ${job.address.city}`],
          ['Checked in', a?.arrivedAt ? `${when(a.arrivedAt)}${a.location?.distanceKm != null ? ` · ${Math.round(a.location.distanceKm * 1000)} m from the address` : ''}` : 'Not yet'],
          ['Wrong codes', `${a?.wrongCodes ?? 0} of ${DOOR_CODE_TRIES}`],
          ['Selfie tries', `${a?.selfie?.tries ?? 0}`],
          ['In Sleek Protect Pay', naira(job.escrow.state === 'held' ? job.escrow.amount : 0)],
          ['Outcome', a?.clearedAt ? `Cleared ${when(a.clearedAt)} (${a.clearedBy === 'code' ? 'door code' : a.clearedBy === 'customer' ? 'customer let them start' : 'by support'})` : job.status === 'cancelled' ? 'Stopped and refunded' : a?.lockedAt ? 'Blocked, waiting for support' : 'Trying again: new selfie and door code'],
        ]}
      />
      <h3 style={{ marginTop: 16 }}>Job timeline</h3>
      <ul className="small" style={{ paddingLeft: 18 }}>
        {job.timeline.slice(-8).map((t, i) => (
          <li key={i}>
            <span className="muted">{when(t.at)}</span> · {t.label}
          </li>
        ))}
      </ul>
      {pending ? (
        <Gate perm="safety.manage">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <Btn kind="good" onClick={() => setAsk('let_start')}>
              Right person: let the job start
            </Btn>
            <Btn onClick={() => setAsk('new_code')}>Send a new door code</Btn>
            <Btn kind="danger" onClick={() => setAsk('refund')}>
              Stop the job & refund
            </Btn>
          </div>
        </Gate>
      ) : null}
      {ask ? (
        <ReasonModal
          title={ask === 'let_start' ? 'Let the job start?' : ask === 'new_code' ? 'Send a new door code?' : 'Stop the job and refund in full?'}
          body={ask === 'let_start' ? 'Only after you’ve spoken to both and the face matches the verified ID.' : ask === 'new_code' ? 'The customer (or their contact) gets a new code; the artisan tries again. A failed selfie must be retaken.' : 'The customer gets everything in Sleek Protect Pay back. Use when the wrong person came.'}
          confirm={ask === 'let_start' ? 'Let it start' : ask === 'new_code' ? 'Send new code' : 'Refund'}
          danger={ask === 'refund'}
          onCancel={() => setAsk(null)}
          onConfirm={(reason) => {
            const r = ask === 'refund' ? requestRefund(job.id, reason) : runOp('arrival.decide', { jobId: job.id, action: ask, reason });
            if (r.ok) {
              if (ask === 'refund' && job.arrival?.alertId) runOp('safety.status', { alertId: job.arrival.alertId, status: 'resolved' });
              done(r, ask === 'let_start' ? 'The artisan can start' : ask === 'new_code' ? 'New code sent' : 'Refund sent');
              setAsk(null);
            }
            return r;
          }}
        />
      ) : null}
    </Drawer>
  );
}

export function Screening() {
  const s = useStore();
  const strikes = s.platformConfig?.offAppStrikesToSuspend ?? 5;
  return (
    <Panel pad={false} title="Blocked contact sharing" right={<span className="small muted">Auto-suspension after {strikes} attempts in 30 days</span>}>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Who</th>
              <th>What was blocked</th>
              <th>Type</th>
              <th>When</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {s.violations.map((v) => {
              const n = s.violations.filter((x) => x.userId === v.userId).length;
              return (
                <tr key={v.id}>
                  <td>
                    <div className="cellname">{name(s, v.userId)}</div>
                    <div className="tiny muted">
                      {v.role} · {n} attempt{n === 1 ? '' : 's'}
                    </div>
                  </td>
                  <td className="small">“{v.excerpt}”</td>
                  <td>
                    {v.types.map((t) => (
                      <Badge key={t} tone="bad">
                        {t.replace(/_/g, ' ')}
                      </Badge>
                    ))}
                  </td>
                  <td className="small muted">{when(v.at)}</td>
                  <td>
                    <Gate perm="screening.review" quiet>
                      {v.reviewed ? (
                        <Badge tone="good">Reviewed</Badge>
                      ) : (
                        <Btn sm kind="ghost" onClick={() => done(runOp('screening.reviewed', { violationId: v.id, reviewed: true }), 'Block confirmed')}>
                          Confirm block
                        </Btn>
                      )}
                    </Gate>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!s.violations.length ? <Empty>No blocked messages.</Empty> : null}
      </div>
    </Panel>
  );
}
