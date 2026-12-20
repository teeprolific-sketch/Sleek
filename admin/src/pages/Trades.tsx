import React from 'react';
import { CATEGORY_GROUPS } from '../../../src/data/categories';
import type { TradeRequest } from '../../../src/domain/types';
import { useStore } from '../../../src/store';
import { runOp } from '../ops';
import { Badge, Btn, done, Drawer, Empty, Gate, KV, Panel, Tabs, when } from '../ui';

/**
 * New trades: artisans whose trade isn't on the list tap “Other” and send it with
 * photos of themselves at work and any certificate. Sleek edits the name,
 * description, group and risk, then approves it (it goes live for everyone and
 * the artisan is verified for it) or rejects it with a reason.
 */
export function Trades() {
  const s = useStore();
  const [tab, setTab] = React.useState<'in_review' | 'approved' | 'rejected'>('in_review');
  const [open, setOpen] = React.useState<TradeRequest | null>(null);
  const list = s.tradeRequests.filter((r) => r.status === tab);
  const who = (r: TradeRequest) => {
    const a = s.artisans.find((x) => x.id === r.artisanId);
    const w = a?.workers.find((x) => x.id === r.workerId);
    return `${w ? `${w.name} · ` : ''}${a?.businessName ?? a?.name ?? r.artisanId}`;
  };
  return (
    <>
      <Panel
        pad={false}
        title={`New trades (${s.tradeRequests.filter((r) => r.status === 'in_review').length} to review)`}
        right={<Tabs value={tab} onChange={setTab} options={[{ value: 'in_review', label: 'To review' }, { value: 'approved', label: 'Live' }, { value: 'rejected', label: 'Rejected' }]} />}
      >
        {list.length ? (
          <table>
            <thead>
              <tr>
                <th>Trade</th>
                <th>From</th>
                <th>Group</th>
                <th>Evidence</th>
                <th>Sent</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.name}</b>
                    <div className="small muted">{r.description}</div>
                  </td>
                  <td>{who(r)}</td>
                  <td>{r.group}</td>
                  <td>
                    {r.photos.length} photos{r.certificate ? <> · <Badge tone="good">Certificate</Badge></> : null}
                  </td>
                  <td className="small muted">{when(r.submittedAt)}</td>
                  <td>
                    <Btn sm kind={r.status === 'in_review' ? 'primary' : 'ghost'} onClick={() => setOpen(r)}>
                      {r.status === 'in_review' ? 'Review' : 'View'}
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>{tab === 'in_review' ? 'No new trades waiting. When an artisan taps “Other”, it shows here.' : 'Nothing here yet.'}</Empty>
        )}
      </Panel>
      {open ? <Review r={open} who={who(open)} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function Review({ r, who, onClose }: { r: TradeRequest; who: string; onClose: () => void }) {
  const [name, setName] = React.useState(r.name);
  const [desc, setDesc] = React.useState(r.description);
  const [group, setGroup] = React.useState(r.group);
  const [risk, setRisk] = React.useState<'standard' | 'high'>('standard');
  const [keywords, setKeywords] = React.useState('');
  const [note, setNote] = React.useState('');
  const pending = r.status === 'in_review';
  const decide = (decision: 'approved' | 'rejected') => {
    const out = done(
      runOp('trade.decide', { requestId: r.id, artisanId: r.artisanId, decision, name, description: desc, group, risk, keywords: keywords.split(',').map((k) => k.trim()).filter(Boolean), reason: note }),
      decision === 'approved' ? `${name} is live on Sleek` : 'Rejection sent',
    );
    if (out.ok) onClose();
  };
  return (
    <Drawer title={pending ? `Review: ${r.name}` : r.name} sub={who} onClose={onClose}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
        {r.photos.map((ph) => (
          <img key={ph.id} src={ph.uri} alt="Proof-of-work photo" style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 8, border: ph.faceVisible ? '1px solid #CBD5E1' : '2px solid #DC2626' }} />
        ))}
      </div>
      {r.certificate ? <img src={r.certificate.uri} alt="Certificate" style={{ maxWidth: 260, borderRadius: 8, marginBottom: 12 }} /> : <p className="small muted">No certificate sent.</p>}
      {pending ? (
        <Gate perm="verify.decide">
          <div className="field">
            <label htmlFor="tn">Trade name (as customers will see it)</label>
            <input id="tn" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          </div>
          <div className="field">
            <label htmlFor="td">What they do (shown when customers tap the trade)</label>
            <textarea id="td" className="input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} />
          </div>
          <div className="field">
            <label htmlFor="tg">Group</label>
            <select id="tg" className="input" value={group} onChange={(e) => setGroup(e.target.value)}>
              {CATEGORY_GROUPS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tr">Risk</label>
            <select id="tr" className="input" value={risk} onChange={(e) => setRisk(e.target.value as 'standard' | 'high')}>
              <option value="standard">Standard</option>
              <option value="high">High-risk (certificate, under-18s can’t offer it)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="tk">Search words (comma separated)</label>
            <input id="tk" className="input" placeholder="e.g. hood, extractor, chimney" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="tnote">Note to the artisan (needed to reject)</label>
            <textarea id="tnote" className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="good" onClick={() => decide('approved')}>
              Approve & make live
            </Btn>
            <Btn kind="danger" onClick={() => decide('rejected')}>
              Reject
            </Btn>
          </div>
        </Gate>
      ) : (
        <KV
          rows={[
            ['Status', r.status === 'approved' ? <Badge tone="good">Live</Badge> : <Badge tone="bad">Rejected</Badge>],
            ['Group', r.group],
            ['Description', r.description],
            ['Decided', `${when(r.decidedAt)} by ${r.reviewedBy ?? '—'}`],
            ['Note', r.reviewerNote ?? '—'],
          ]}
        />
      )}
    </Drawer>
  );
}
