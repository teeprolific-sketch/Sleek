import React from 'react';
import { isMinor } from '../../../src/domain/age';
import { category } from '../../../src/data/categories';
import { idSummary } from '../../../src/domain/idDocuments';
import type { Guarantor, PostReview, SkillPhoto } from '../../../src/domain/types';
import { checkPoint } from '../../../src/domain/marketCheck';
import { REVIEW_SLA_HOURS, reviewHoursLeft } from '../../../src/domain/verification';
import { useStore } from '../../../src/store';
import { runOp } from '../ops';
import { Badge, Btn, done, Drawer, Empty, Gate, KV, Panel, ReasonModal, Tabs, when } from '../ui';
import sampleMp4 from '../assets/sample-review.mp4';
import sampleWebm from '../assets/sample-review.webm';

/** A real recording can be played only if it is a reachable URL (signed link from storage). */
const playable = (uri?: string) => !!uri && /^(https?:|blob:|data:video)/.test(uri);

const sampleUrls: Record<string, string> = {};
/** The demo's sample clip, served as a blob URL (WebM for Chromium/Firefox, MP4 for Safari). */
function sampleSrc(kind: 'webm' | 'mp4'): string {
  if (!sampleUrls[kind]) {
    const bin = atob(kind === 'webm' ? sampleWebm : sampleMp4);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    sampleUrls[kind] = URL.createObjectURL(new Blob([bytes], { type: `video/${kind}` }));
  }
  return sampleUrls[kind];
}

/**
 * The reviewer must watch the recording to the end before they can approve it.
 * Playback speed can be changed from the player's menu for long (up to 10 minute) videos.
 */
function ReviewPlayer({ uri, seconds, label, onWatched, watched }: { uri?: string; seconds?: number; label: string; onWatched: () => void; watched: boolean }) {
  const real = playable(uri);
  return (
    <div className="player">
      {real ? (
        <video key={uri} src={uri} controls playsInline preload="metadata" onEnded={onWatched} aria-label={label} />
      ) : (
        <video key="sample" controls playsInline preload="metadata" onEnded={onWatched} aria-label={label}>
          <source src={sampleSrc('webm')} type="video/webm" />
          <source src={sampleSrc('mp4')} type="video/mp4" />
        </video>
      )}
      <div className="cap">
        <span>
          <b>{label}</b> · {real ? `${seconds ?? '?'}s recorded live in the app` : `sample clip: the demo can’t carry the real ${seconds ?? ''}s recording`}
        </span>
        {watched ? <span className="watched">Watched ✓</span> : <span>Watch to the end to approve</span>}
      </div>
    </div>
  );
}

interface AuditItem {
  key: string;
  kind: 'identity' | 'skill';
  userId: string;
  workerId?: string;
  categoryId?: string;
  who: string;
  account: string;
  detail: string;
  at?: string;
  review: PostReview;
  highRisk: boolean;
}

/** Something the Sleek team must decide before the person can work (due within 24 hours). */
interface ReviewItem {
  key: string;
  kind: 'skill' | 'guarantor';
  userId: string;
  workerId?: string;
  categoryId?: string;
  who: string;
  account: string;
  submittedAt: string;
  highRisk: boolean;
  videoSec?: number;
  videoUri?: string;
  face?: number;
  guarantor?: Guarantor;
  minor?: boolean;
  /** Proof-of-work photos (the artisan at work, face visible). */
  photos?: SkillPhoto[];
}

const dueLabel = (submittedAt: string) => {
  const h = reviewHoursLeft(submittedAt);
  return h > 0 ? { text: `Due in ${h}h`, tone: h <= 4 ? ('warn' as const) : ('info' as const) } : { text: h === 0 ? 'Due now' : `Overdue ${-h}h`, tone: 'bad' as const };
};

/**
 * Verification: the Sleek team decides every skill video and every guarantor live
 * check before the person can work, within 24 hours. The audit tab is for
 * identity checks (which pass automatically) and older instant approvals.
 */
export function Verification() {
  const s = useStore();
  const [tab, setTab] = React.useState<'review' | 'market' | 'pending' | 'revoked' | 'confirmed'>('review');
  const [failCheck, setFailCheck] = React.useState<string | null>(null);
  const [revoke, setRevoke] = React.useState<AuditItem | null>(null);
  const [open, setOpenItem] = React.useState<ReviewItem | null>(null);
  const [watched, setWatched] = React.useState<Record<string, boolean>>({});
  const setOpen = (i: ReviewItem | null) => setOpenItem(i);
  const [reject, setReject] = React.useState<{ item: ReviewItem; decision: 'rejected' | 'needs_more' } | null>(null);

  // ---- review queue (before work) ----
  const queue: ReviewItem[] = [];
  const pros = [...s.artisans.map((a) => ({ u: a, account: a.businessName ?? a.name })), ...s.sellers.map((x) => ({ u: x, account: `${x.businessName} (seller)` })), ...s.couriers.map((x) => ({ u: x, account: `${x.name} (rider)` }))];
  for (const { u, account } of pros) {
    const g = u.guarantor;
    if (g?.check === 'submitted' && g.submission) queue.push({ key: `${u.id}:g`, kind: 'guarantor', userId: u.id, who: g.name, account, submittedAt: g.submission.submittedAt, highRisk: false, minor: isMinor(u), videoSec: g.submission.videoSec, videoUri: g.submission.videoUri, face: g.submission.faceMatchScore, guarantor: g });
    if (u.role !== 'artisan') continue;
    const skills = [...u.skills.map((k) => ({ k, w: undefined as undefined | { id: string; name: string } })), ...u.workers.flatMap((w) => w.skills.map((k) => ({ k, w: { id: w.id, name: w.name } })))];
    for (const { k, w } of skills) {
      if (k.status !== 'in_review' && k.status !== 'submitted') continue;
      const cat = category(k.categoryId);
      queue.push({ key: `${u.id}:${w?.id ?? ''}:${k.categoryId}`, kind: 'skill', userId: u.id, workerId: w?.id, categoryId: k.categoryId, who: w?.name ?? u.name, account, submittedAt: k.submittedAt ?? new Date().toISOString(), highRisk: cat.risk === 'high', videoSec: k.video?.durationSec, videoUri: k.video?.uri, face: k.photos?.length ? Math.min(...k.photos.map((p) => p.faceMatchScore ?? 0)) : k.video?.faceMatchScore, photos: k.photos });
    }
  }
  queue.sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const marketChecks = s.artisans.filter((a) => a.marketCheck?.status === 'booked').sort((a, b) => a.marketCheck!.slot.localeCompare(b.marketCheck!.slot));
  const overdue = queue.filter((q) => reviewHoursLeft(q.submittedAt) <= 0).length;

  // ---- audit (after automatic identity checks) ----
  const items: AuditItem[] = [];
  for (const a of s.artisans) {
    const acct = a.businessName ?? a.name;
    if (a.identity.faceMatch === 'passed') items.push({ key: `${a.id}:id`, kind: 'identity', userId: a.id, who: a.name, account: acct, detail: `${idSummary(a.identity.idType, a.identity.ninLast4)} · face ${Math.round((a.identity.faceMatchScore ?? 0) * 100)}%${a.identity.docPhotoOk ? ' · ID photo checked' : ''}`, at: a.identity.verifiedAt, review: a.identity.postReview ?? 'confirmed', highRisk: false });
    for (const w of a.workers) if (w.identity.faceMatch === 'passed') items.push({ key: `${a.id}:${w.id}:id`, kind: 'identity', userId: a.id, workerId: w.id, who: w.name, account: acct, detail: `Worker · ${idSummary(w.identity.idType, w.identity.ninLast4)} · face ${Math.round((w.identity.faceMatchScore ?? 0) * 100)}%`, at: w.identity.verifiedAt, review: w.identity.postReview ?? 'confirmed', highRisk: false });
    const skills = [...a.skills.map((k) => ({ k, w: undefined as undefined | { id: string; name: string } })), ...a.workers.flatMap((w) => w.skills.map((k) => ({ k, w: { id: w.id, name: w.name } })))];
    for (const { k, w } of skills) {
      if (k.status !== 'approved' && k.postReview !== 'revoked') continue;
      const cat = category(k.categoryId);
      items.push({ key: `${a.id}:${w?.id ?? ''}:${k.categoryId}`, kind: 'skill', userId: a.id, workerId: w?.id, categoryId: k.categoryId, who: w?.name ?? a.name, account: acct, detail: `${cat.name}${k.video ? ` · ${k.video.durationSec}s video · face ${Math.round(k.video.faceMatchScore * 100)}%` : ''}${k.reviewedBy ? ` · approved by ${k.reviewedBy}` : ''}`, at: k.decidedAt ?? k.submittedAt, review: k.postReview ?? 'confirmed', highRisk: cat.risk === 'high' });
    }
  }
  for (const x of s.sellers) if (x.identity.faceMatch === 'passed') items.push({ key: `${x.id}:id`, kind: 'identity', userId: x.id, who: x.name, account: `${x.businessName} (seller)`, detail: `${idSummary(x.identity.idType, x.identity.ninLast4)} · face ${Math.round((x.identity.faceMatchScore ?? 0) * 100)}%`, at: x.identity.verifiedAt, review: x.identity.postReview ?? 'confirmed', highRisk: false });

  const auditTab = tab === 'review' ? 'pending' : tab;
  const all = items.filter((i) => i.review === auditTab).sort((a, b) => Number(b.highRisk) - Number(a.highRisk) || (b.at ?? '').localeCompare(a.at ?? ''));
  const list = all.slice(0, 200);
  const count = (r: PostReview) => items.filter((i) => i.review === r).length;

  const decideAudit = (i: AuditItem, review: PostReview, reason = '') =>
    i.kind === 'identity' ? runOp('identity.review', { userId: i.userId, workerId: i.workerId, review, reason }) : runOp('skill.review', { artisanId: i.userId, workerId: i.workerId, categoryId: i.categoryId, review, reason });
  const approve = (i: ReviewItem) => {
    const r = i.kind === 'guarantor' ? runOp('guarantor.review', { userId: i.userId, decision: 'verified' }) : runOp('skill.decide', { artisanId: i.userId, workerId: i.workerId, categoryId: i.categoryId, decision: 'approved', quality: 4.5 });
    const d = done(r, i.kind === 'guarantor' ? 'Guarantor verified' : 'Skill approved: now visible to customers');
    if (d.ok) setOpen(null);
  };

  return (
    <>
      <div className="notice small">
        The Sleek team decides every set of <b style={{ display: 'inline' }}>proof-of-work photos</b> (3–6 photos of the artisan at work, face visible) and every <b style={{ display: 'inline' }}>guarantor live check</b> (video + photo of their physical ID) before the person can receive work. Target: within {REVIEW_SLA_HOURS} hours of submission. Identity checks (any accepted ID, photo of the hard copy, liveness, face match) pass automatically and are audited afterwards.
      </div>
      <Panel
        pad={false}
        title={
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'review', label: `Review before work (${queue.length}${overdue ? `, ${overdue} overdue` : ''})` },
              { value: 'market', label: `In-person checks (${marketChecks.length})` },
              { value: 'pending', label: `Identity audit (${count('pending')})` },
              { value: 'revoked', label: `Revoked (${count('revoked')})` },
              { value: 'confirmed', label: `Confirmed (${count('confirmed')})` },
            ]}
          />
        }
      >
        {tab === 'review' ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Who</th>
                  <th>What to review</th>
                  <th>Sent</th>
                  <th>Deadline</th>
                  <th style={{ textAlign: 'right' }}>Decision</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((i) => {
                  const due = dueLabel(i.submittedAt);
                  return (
                    <tr key={i.key}>
                      <td>
                        <div className="cellname">{i.who}</div>
                        <div className="tiny muted">{i.kind === 'guarantor' ? `Guarantor for ${i.account}` : i.account}</div>
                      </td>
                      <td>
                        <div className="row">
                          <Badge tone="info">{i.kind === 'guarantor' ? 'Guarantor live check' : `Skill: ${category(i.categoryId!).name}`}</Badge>
                          {i.highRisk ? <Badge tone="warn">High-risk trade</Badge> : null}
                          {i.minor ? <Badge tone="warn">Under 18: parent or guardian</Badge> : null}
                        </div>
                        <div className="small muted" style={{ marginTop: 4 }}>
                          {i.photos?.length ? `${i.photos.length} photos` : i.videoSec ? `${i.videoSec}s video` : 'Video'} · face match {Math.round((i.face ?? 0) * 100)}%{i.guarantor?.submission ? ` · ${idSummary(i.guarantor.submission.idType, i.guarantor.submission.idLast4)}` : ''}
                        </div>
                      </td>
                      <td className="small muted">{when(i.submittedAt)}</td>
                      <td>
                        <Badge tone={due.tone}>{due.text}</Badge>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Btn sm kind="ghost" onClick={() => setOpen(i)}>
                          {i.photos?.length ? 'View & decide' : '▶ Watch & decide'}
                        </Btn>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!queue.length ? <Empty>Nothing waiting. New proof-of-work photos and guarantor live checks show up here.</Empty> : null}
          </div>
        ) : tab === 'market' ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Artisan</th>
                  <th>Hub</th>
                  <th>Booked for</th>
                  <th style={{ textAlign: 'right' }}>Result</th>
                </tr>
              </thead>
              <tbody>
                {marketChecks.map((a) => {
                  const p = checkPoint(a.marketCheck!.pointId);
                  return (
                    <tr key={a.id}>
                      <td>
                        <div className="cellname">{a.name}</div>
                        <div className="tiny muted">
                          {a.businessName ?? a.accountType} · {a.skills.filter((k) => k.status === 'approved').map((k) => category(k.categoryId).name).join(', ')}
                        </div>
                      </td>
                      <td>
                        <div className="small">{p?.market ?? a.marketCheck!.pointId}</div>
                        <div className="tiny muted">{p?.area}</div>
                      </td>
                      <td className="small muted">{when(a.marketCheck!.slot)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Gate perm="verify.decide">
                          <div className="row" style={{ justifyContent: 'flex-end' }}>
                            <Btn sm kind="good" onClick={() => done(runOp('market.decide', { artisanId: a.id, passed: true }), 'Market Verified badge added')}>
                              Passed
                            </Btn>
                            <Btn sm kind="danger" onClick={() => setFailCheck(a.id)}>
                              Not passed
                            </Btn>
                          </div>
                        </Gate>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!marketChecks.length ? <Empty>No in-person checks booked. Lagos artisans book a 30-minute check at a Sleek hub; the agent records the result here.</Empty> : null}
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Check</th>
                  <th>Passed</th>
                  <th style={{ textAlign: 'right' }}>Decision</th>
                </tr>
              </thead>
              <tbody>
                {list.map((i) => (
                  <tr key={i.key}>
                    <td>
                      <div className="cellname">{i.who}</div>
                      {i.account !== i.who ? <div className="tiny muted">{i.account}</div> : null}
                    </td>
                    <td>
                      <div className="row">
                        <Badge tone="info">{i.kind === 'identity' ? 'Identity' : 'Skill'}</Badge>
                        {i.highRisk ? <Badge tone="warn">High-risk trade</Badge> : null}
                      </div>
                      <div className="small muted" style={{ marginTop: 4 }}>
                        {i.detail}
                      </div>
                    </td>
                    <td className="small muted">{when(i.at)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Gate perm="verify.decide">
                        <div className="row" style={{ justifyContent: 'flex-end' }}>
                          {tab !== 'confirmed' ? (
                            <Btn sm kind="good" onClick={() => done(decideAudit(i, 'confirmed'), 'Confirmed')}>
                              Confirm
                            </Btn>
                          ) : null}
                          {tab !== 'revoked' ? (
                            <Btn sm kind="danger" onClick={() => setRevoke(i)}>
                              Revoke
                            </Btn>
                          ) : null}
                        </div>
                      </Gate>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {all.length > list.length ? <div className="small muted" style={{ padding: 12 }}>Showing the newest 200 of {all.length}. Search for a person in People to see their checks.</div> : null}
            {!list.length ? <Empty>{tab === 'pending' ? 'Nothing to audit.' : 'Nothing here.'}</Empty> : null}
          </div>
        )}
      </Panel>

      {open ? (
        <Drawer title={open.kind === 'guarantor' ? `Guarantor: ${open.who}` : `${category(open.categoryId!).name}: ${open.who}`} sub={open.kind === 'guarantor' ? `Vouching for ${open.account}` : open.account} onClose={() => setOpen(null)}>
          {open.photos?.length ? (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {open.photos.map((ph) => (
                  <figure key={ph.id} style={{ margin: 0 }}>
                    <img src={ph.uri} alt="Proof-of-work photo" style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 8, border: ph.faceVisible ? '1px solid #CBD5E1' : '2px solid #DC2626' }} />
                    <figcaption className="tiny muted">{ph.faceVisible ? `Face ${Math.round((ph.faceMatchScore ?? 0) * 100)}%` : 'No face found'}</figcaption>
                  </figure>
                ))}
              </div>
              <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '10px 0' }}>
                <input type="checkbox" checked={!!watched[open.key]} onChange={(e) => setWatched((w) => ({ ...w, [open.key]: e.target.checked }))} />
                I’ve looked at every photo
              </label>
            </div>
          ) : (
          <ReviewPlayer uri={open.videoUri} seconds={open.videoSec} label={open.kind === 'guarantor' ? 'Guarantor’s live video' : `${category(open.categoryId!).name} skill video`} watched={!!watched[open.key]} onWatched={() => setWatched((w) => ({ ...w, [open.key]: true }))} />
          )}
          {open.kind === 'guarantor' && open.guarantor?.submission ? (
            <KV
              rows={[
                ['Registered as', `${open.guarantor.name} · ${open.guarantor.relationship} · ${open.guarantor.occupation}`],
                ['Name said on video', open.guarantor.submission.statedName],
                ['Occupation said', open.guarantor.submission.statedOccupation],
                ...(open.minor ? ([['Guardian consent', open.guarantor.submission.guardianConsent ? 'Given: parent or legal guardian of a 16–17-year-old' : 'NOT given']] as [string, React.ReactNode][]) : []),
                ['Random question', open.guarantor.submission.question],
                ['Their answer', open.guarantor.submission.answer],
                ['Video', `${open.guarantor.submission.videoSec}s · liveness ${open.guarantor.submission.livenessPassed ? 'passed' : 'failed'} · face match ${Math.round(open.guarantor.submission.faceMatchScore * 100)}%`],
                ['ID', `${idSummary(open.guarantor.submission.idType, open.guarantor.submission.idLast4)} · checked with the issuer`],
                ['ID photo', open.guarantor.submission.idPhotoUri ? <img key="p" src={open.guarantor.submission.idPhotoUri} alt="Guarantor ID photo" style={{ maxWidth: 220, borderRadius: 8 }} /> : '—'],
                ['Link', `Sent ${when(open.guarantor.link?.sentAt)} · expires ${when(open.guarantor.link?.expiresAt)}`],
                ['Deadline', dueLabel(open.submittedAt).text],
              ]}
            />
          ) : (
            <KV
              rows={[
                ['Trade', `${category(open.categoryId!).name}${open.highRisk ? ' (high-risk: check the certificate)' : ''}`],
                open.photos?.length
                  ? ['Photos', `${open.photos.length} taken in the Sleek camera · lowest face match ${Math.round((open.face ?? 0) * 100)}%`]
                  : ['Video', `${open.videoSec ?? '?'}s (max 10 min) · recorded live in the app · face match ${Math.round((open.face ?? 0) * 100)}%`],
                ['What it must show', open.photos?.length ? `The same person as the verified ID, face visible, doing real ${category(open.categoryId!).name.toLowerCase()} work.` : category(open.categoryId!).videoBrief],
                ['Sent', when(open.submittedAt)],
                ['Deadline', dueLabel(open.submittedAt).text],
              ]}
            />
          )}
          <div className="small muted" style={{ margin: '12px 0' }}>
            {open.kind === 'guarantor' ? 'Check that the name and occupation match, the answer is plausible, the face matches the ID photo, and the ID photo is of a physical card (not a screen or photocopy).' : open.photos?.length ? 'Look at every photo. Approve only if each shows the same person as the verified ID doing real work in this trade, competently and safely. Reject stock or downloaded pictures.' : 'Watch the whole video. Approve only if it shows real work in this trade, done competently and safely, by the same person as the verified ID.'}
          </div>
          <Gate perm="verify.decide">
            <div className="row">
              <Btn kind="good" disabled={!watched[open.key]} title={watched[open.key] ? undefined : open.photos?.length ? 'Look at every photo first' : 'Watch the whole video first'} onClick={() => approve(open)}>
                {open.kind === 'guarantor' ? 'Verify guarantor' : 'Approve skill'}
              </Btn>
              {open.kind === 'skill' ? (
                <Btn kind="ghost" onClick={() => setReject({ item: open, decision: 'needs_more' })}>
                  {open.photos?.length ? 'Ask for new photos' : 'Ask for a new video'}
                </Btn>
              ) : null}
              <Btn kind="danger" onClick={() => setReject({ item: open, decision: 'rejected' })}>
                Reject
              </Btn>
            </div>
          </Gate>
        </Drawer>
      ) : null}

      {reject ? (
        <ReasonModal
          title={reject.item.kind === 'guarantor' ? `Reject guarantor ${reject.item.who}?` : reject.decision === 'needs_more' ? 'Ask for new photos?' : `Reject ${category(reject.item.categoryId!).name}?`}
          body={reject.item.kind === 'guarantor' ? 'The person is told the reason and can send a new link or choose another guarantor.' : 'The artisan is emailed this reason and can take new photos.'}
          confirm={reject.decision === 'needs_more' ? 'Send request' : 'Reject'}
          danger={reject.decision === 'rejected'}
          onCancel={() => setReject(null)}
          onConfirm={(reason) => {
            const r = done(reject.item.kind === 'guarantor' ? runOp('guarantor.review', { userId: reject.item.userId, decision: 'rejected', reason }) : runOp('skill.decide', { artisanId: reject.item.userId, workerId: reject.item.workerId, categoryId: reject.item.categoryId, decision: reject.decision, reason }), 'Decision sent');
            if (r.ok) {
              setReject(null);
              setOpen(null);
            }
            return r;
          }}
        />
      ) : null}

      {failCheck ? (
        <ReasonModal
          title="Check not passed?"
          body="The artisan is told this reason and can book again in 30 days."
          confirm="Record result"
          danger
          onCancel={() => setFailCheck(null)}
          onConfirm={(reason) => {
            const r = done(runOp('market.decide', { artisanId: failCheck, passed: false, reason }), 'Result recorded');
            if (r.ok) setFailCheck(null);
            return r;
          }}
        />
      ) : null}

      {revoke ? (
        <ReasonModal
          title={`Revoke ${revoke.kind === 'identity' ? 'identity' : category(revoke.categoryId!).name} for ${revoke.who}?`}
          body={revoke.kind === 'identity' ? 'They go offline and can’t take jobs or sell until it’s resolved. They’re emailed this reason.' : 'They can’t take jobs in this trade until they send new photos. They’re emailed this reason.'}
          confirm="Revoke"
          danger
          onCancel={() => setRevoke(null)}
          onConfirm={(reason) => {
            const r = done(decideAudit(revoke, 'revoked', reason), 'Revoked and emailed');
            if (r.ok) setRevoke(null);
            return r;
          }}
        />
      ) : null}
    </>
  );
}
