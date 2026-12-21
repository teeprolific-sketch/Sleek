import React from 'react';
import type { Job } from '../../../src/domain/types';
import { useStore } from '../../../src/store';
import { naira } from '../../../src/utils/format';
import { runOp } from '../ops';
import { Badge, Btn, done, Drawer, Empty, Gate, KV, Panel, ReasonModal, Tabs, when } from '../ui';

export function Disputes() {
  const s = useStore();
  const [tab, setTab] = React.useState<'disputes' | 'claims' | 'noshow'>('disputes');
  const [appeal, setAppeal] = React.useState<string | null>(null);
  const appeals = s.jobs.filter((j) => j.noShow?.appeal);
  const [open, setOpen] = React.useState<string | null>(null);
  const name = (id: string) => s.customers.find((c) => c.id === id)?.name ?? s.artisans.find((a) => a.id === id)?.businessName ?? s.artisans.find((a) => a.id === id)?.name ?? id;
  const d = s.disputes.find((x) => x.id === open);
  return (
    <>
      <Panel pad={false} title={<Tabs value={tab} onChange={setTab} options={[{ value: 'disputes', label: `Disputes (${s.disputes.filter((x) => x.status !== 'resolved').length} open)` }, { value: 'claims', label: `Sleek Protection claims (${s.guaranteeClaims.filter((c) => c.status === 'submitted').length})` }, { value: 'noshow', label: `No-show appeals (${appeals.filter((j) => j.noShow!.appeal!.status === 'open').length})` }]} />}>
        {tab === 'disputes' ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Opened by</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>In Sleek Protect Pay</th>
                </tr>
              </thead>
              <tbody>
                {s.disputes.map((x) => {
                  const j = s.jobs.find((jj) => jj.id === x.jobId);
                  return (
                    <tr key={x.id} className="click" onClick={() => setOpen(x.id)}>
                      <td>
                        <div className="cellname">{j?.title}</div>
                        <div className="tiny muted">
                          {name(j?.customerId ?? '')} vs {name(j?.artisanId ?? '')}
                        </div>
                      </td>
                      <td className="small">{x.openedBy}</td>
                      <td className="small">{x.reason.replace(/_/g, ' ')}</td>
                      <td>
                        <Badge tone={x.status === 'resolved' ? 'good' : x.status === 'under_review' ? 'info' : 'warn'}>{x.status.replace('_', ' ')}</Badge>
                      </td>
                      <td className="tnum" style={{ textAlign: 'right' }}>
                        {naira(j?.escrow.amount ?? 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!s.disputes.length ? <Empty>No disputes.</Empty> : null}
          </div>
        ) : tab === 'noshow' ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Customer says</th>
                  <th style={{ textAlign: 'right' }}>At stake</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {appeals.map((j) => {
                  const ap = j.noShow!.appeal!;
                  return (
                    <tr key={j.id}>
                      <td>
                        <div className="cellname">{j.title}</div>
                        <div className="tiny muted">
                          {name(j.customerId)} · {when(ap.at)}
                        </div>
                      </td>
                      <td className="small">“{ap.text}”</td>
                      <td style={{ textAlign: 'right' }}>{naira(j.noShow!.feeToArtisan + j.noShow!.tripToArtisan)}</td>
                      <td>
                        <Badge tone={ap.status === 'open' ? 'warn' : ap.status === 'reversed' ? 'good' : 'neutral'}>{ap.status === 'open' ? 'to decide' : ap.status === 'reversed' ? 'upheld' : 'not upheld'}</Badge>
                      </td>
                      <td>
                        <Btn sm kind={ap.status === 'open' ? 'primary' : 'ghost'} onClick={() => setAppeal(j.id)}>
                          {ap.status === 'open' ? 'Review' : 'View'}
                        </Btn>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!appeals.length ? <Empty>No no-show appeals. Customers can appeal a no-show within 14 days.</Empty> : null}
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>What went wrong</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {s.guaranteeClaims.map((c) => {
                  const j = s.jobs.find((jj) => jj.id === c.jobId);
                  const cap = Math.min(s.platformConfig?.protectionCap ?? 50_000, j?.escrow.amount ?? 0);
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="cellname">{j?.title}</div>
                        <div className="tiny muted">{name(c.customerId)} · {when(c.at)}</div>
                      </td>
                      <td className="small">{c.details}</td>
                      <td>
                        <Badge tone={c.status === 'approved' ? 'good' : c.status === 'declined' ? 'bad' : 'warn'}>{c.status}</Badge>
                      </td>
                      <td>
                        {c.status === 'submitted' ? (
                          <Gate perm="disputes.resolve" quiet>
                            <div className="row">
                              <Btn sm kind="good" onClick={() => done(runOp('claim.decide', { claimId: c.id, approve: true, payout: cap }), `Approved ${naira(cap)}`)}>
                                Pay {naira(cap)}
                              </Btn>
                              <Btn sm kind="ghost" onClick={() => done(runOp('claim.decide', { claimId: c.id, approve: false }), 'Declined')}>
                                Decline
                              </Btn>
                            </div>
                          </Gate>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!s.guaranteeClaims.length ? <Empty>No Sleek Protection claims. Customers can claim within 14 days of release, up to ₦50,000.</Empty> : null}
          </div>
        )}
      </Panel>
      {d ? <DisputeDrawer id={d.id} name={name} onClose={() => setOpen(null)} /> : null}
      {appeal && s.jobs.find((j) => j.id === appeal) ? <AppealDrawer job={s.jobs.find((j) => j.id === appeal)!} name={name} onClose={() => setAppeal(null)} /> : null}
    </>
  );
}

function DisputeDrawer({ id, name, onClose }: { id: string; name: (id: string) => string; onClose: () => void }) {
  const d = useStore((s) => s.disputes.find((x) => x.id === id))!;
  const j = useStore((s) => s.jobs.find((x) => x.id === d.jobId))!;
  const msgs = useStore((s) => s.messages).filter((m) => m.jobId === d.jobId);
  const [outcome, setOutcome] = React.useState<'release_to_artisan' | 'refund_customer' | 'split' | null>(null);
  const [share, setShare] = React.useState(50);
  const rate = useStore((s) => s.platformConfig?.commissionRate ?? 0.2);
  const gross = Math.round(j.escrow.amount * (outcome === 'release_to_artisan' ? 1 : outcome === 'refund_customer' ? 0 : share / 100));
  return (
    <Drawer title={`Dispute: ${j.title}`} sub={`${name(j.customerId)} vs ${name(j.artisanId)}`} onClose={onClose}>
      <KV rows={[['Reason', d.reason.replace(/_/g, ' ')], ['Opened by', `${d.openedBy} · ${when(d.openedAt)}`], ['Their account', d.details], ['Artisan’s reply', d.artisanResponse ?? 'No reply yet'], ['Evidence photos', String(d.evidence.length)], ['In Sleek Protect Pay', naira(j.escrow.amount)], ...(d.resolution ? ([['Decision', `${d.resolution.outcome.replace(/_/g, ' ')} · ${d.resolution.note}`]] as [string, React.ReactNode][]) : [])]} />
      <div>
        <h3>Chat history</h3>
        <div className="chat" style={{ marginTop: 8 }}>
          {msgs.slice(-10).map((m) => (
            <div key={m.id} className={`msg ${m.from === 'system' ? 'sys' : m.from === 'customer' ? 'me' : ''}`}>
              {m.from !== 'system' ? <div className="who">{m.from}</div> : null}
              <div className="small">{m.text}</div>
            </div>
          ))}
        </div>
      </div>
      {d.status !== 'resolved' ? (
        <Gate perm="disputes.resolve">
          <div className="stack">
            <h3>Decide</h3>
            <div className="row">
              <Btn kind="ghost" onClick={() => setOutcome('release_to_artisan')}>
                Pay the artisan
              </Btn>
              <Btn kind="ghost" onClick={() => setOutcome('refund_customer')}>
                Refund the customer
              </Btn>
              <Btn kind="ghost" onClick={() => setOutcome('split')}>
                Split
              </Btn>
            </div>
          </div>
        </Gate>
      ) : null}
      {outcome ? (
        <ReasonModal
          title="Resolve this dispute"
          body={`Artisan receives ${naira(Math.round(gross * (1 - rate)))} (after ${Math.round(rate * 100)}% commission). Customer is refunded ${naira(j.escrow.amount - gross)}. Money moves at once, so this can’t be undone. Both sides see your note.`}
          extra={
            outcome === 'split' ? (
              <div className="field">
                <label htmlFor="share">Artisan’s share: {share}%</label>
                <input id="share" type="range" min={0} max={100} step={5} value={share} onChange={(e) => setShare(Number(e.target.value))} />
              </div>
            ) : undefined
          }
          confirm="Resolve and move money"
          onCancel={() => setOutcome(null)}
          onConfirm={(reason) => {
            const r = done(runOp('dispute.resolve', { disputeId: d.id, outcome, share: share / 100, reason }), 'Dispute resolved');
            if (r.ok) setOutcome(null);
            return r;
          }}
        />
      ) : null}
    </Drawer>
  );
}

/**
 * A customer's appeal against a no-show. Sleek judges on the proof: the artisan's check-in
 * (time, distance, selfie match), the 30-minute wait, the chat and the job's timeline.
 */
function AppealDrawer({ job, name, onClose }: { job: Job; name: (id: string) => string; onClose: () => void }) {
  const s = useStore();
  const [ask, setAsk] = React.useState<null | 'upheld' | 'reversed'>(null);
  const n = job.noShow!;
  const ap = n.appeal!;
  const a = job.arrival;
  const chat = s.messages.filter((m) => m.jobId === job.id).slice(-12);
  return (
    <Drawer title={`No-show appeal · ${job.title}`} sub={`${name(job.customerId)} vs ${name(job.artisanId)}`} onClose={onClose}>
      <p className="small">
        <b>Customer:</b> “{ap.text}”
      </p>
      {ap.evidence.length ? (
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          {ap.evidence.map((e) => (
            <img key={e.id} src={e.uri} alt="Customer evidence" style={{ width: 90, height: 90, objectFit: 'cover', borderRadius: 8 }} />
          ))}
        </div>
      ) : null}
      <h3>Artisan’s proof</h3>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 8 }}>
        {a?.selfie ? <img src={a.selfie.uri} alt="Selfie at the door" style={{ width: 90, height: 110, objectFit: 'cover', borderRadius: 8 }} /> : null}
        <KV
          rows={[
            ['Checked in', a?.arrivedAt ? when(a.arrivedAt) : '—'],
            ['Distance', a?.location?.distanceKm != null ? `${Math.round(a.location.distanceKm * 1000)} m from the address` : '—'],
            ['Selfie', a?.selfie ? `${Math.round(a.selfie.score * 100)}% match` : '—'],
            ['Reported nobody', when(n.waitedFrom)],
            ['Closed', when(n.at)],
            ['Who was to meet them', a?.meet === 'someone' && a.contact ? `${a.contact.name} · ${a.contact.phone}` : a?.meet === 'remote' ? 'Nobody (customer approves remotely)' : 'The customer'],
            ['Artisan’s money', n.payout ? (n.payout.status === 'held' ? `${naira(n.payout.amount)} on hold until ${when(n.payout.releaseAt)} (waits for this decision)` : n.payout.status === 'paid' ? `${naira(n.payout.amount)} paid out` : 'Returned to the customer') : `${naira(n.artisanNet)} paid out at close`],
          ]}
        />
      </div>
      <KV
        rows={[
          ['Fee to artisan', naira(n.feeToArtisan)],
          ['Trip payment', naira(n.tripToArtisan)],
          ['Refunded already', naira(n.refunded)],
          ['If upheld, back to the customer', naira(n.feeToArtisan + n.tripToArtisan)],
        ]}
      />
      <h3 style={{ marginTop: 16 }}>Chat (latest)</h3>
      <ul className="small" style={{ paddingLeft: 18 }}>
        {chat.map((m) => (
          <li key={m.id}>
            <span className="muted">{when(m.at)} · {m.from}</span> {m.text}
          </li>
        ))}
      </ul>
      <h3>Job timeline</h3>
      <ul className="small" style={{ paddingLeft: 18 }}>
        {job.timeline.slice(-10).map((t, i) => (
          <li key={i}>
            <span className="muted">{when(t.at)}</span> · {t.label}
          </li>
        ))}
      </ul>
      {ap.status === 'open' ? (
        <Gate perm="disputes.resolve">
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <Btn kind="good" onClick={() => setAsk('upheld')}>
              No-show stands
            </Btn>
            <Btn kind="danger" onClick={() => setAsk('reversed')}>
              Uphold appeal · return {naira(n.feeToArtisan + n.tripToArtisan)}
            </Btn>
          </div>
        </Gate>
      ) : (
        <p className="small">
          Decided {when(ap.decidedAt)} by {ap.by}: {ap.note}
        </p>
      )}
      {ask ? (
        <ReasonModal
          title={ask === 'reversed' ? 'Uphold the appeal?' : 'Keep the no-show?'}
          body={ask === 'reversed' ? 'The fee and trip payment go back to the customer, out of the artisan’s earnings. Both see your reason.' : 'The artisan keeps the fee and trip payment. Both see your reason.'}
          confirm={ask === 'reversed' ? 'Uphold appeal' : 'Keep no-show'}
          danger={ask === 'reversed'}
          onCancel={() => setAsk(null)}
          onConfirm={(reason) => {
            const r = runOp('noshow.appeal', { jobId: job.id, decision: ask, reason });
            if (r.ok) {
              done(r, ask === 'reversed' ? 'Appeal upheld, money returned' : 'No-show kept');
              setAsk(null);
            }
            return r;
          }}
        />
      ) : null}
    </Drawer>
  );
}
