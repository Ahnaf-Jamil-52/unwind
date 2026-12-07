// Moderator tools: review knots that makers submitted, and choose who may make knots.
// Only subreddit moderators see this (user.isMod). The server enforces it on every call.

import { useEffect, useState } from 'react';
import type { JudgeCodeResponse, MakersResponse, PendingKnot } from '../../shared/api';
import { buildKnot, type BuiltKnot } from '../../shared/maker';
import type { UnwindApi } from '../net/api';
import { audio } from '../audio/engine';
import { ChevronLeftIcon, CloseIcon } from './icons';
import { Mascot } from './Mascot';

const ago = (iso: string) => {
  const m = Math.max(
    1,
    Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  );
  return m < 60
    ? `${m} min ago`
    : m < 1440
      ? `${Math.round(m / 60)} h ago`
      : `${Math.round(m / 1440)} d ago`;
};
const list = (s: string) =>
  s
    .split(',')
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);

/** The drawing as stitched threads on a small fabric disc. */
const Thumb = ({ k, size }: { k: PendingKnot; size: number }) => (
  <svg
    className="mod-thumb"
    width={size}
    height={size}
    viewBox="0 0 1 1"
    aria-hidden="true"
  >
    <circle cx="0.5" cy="0.5" r="0.48" className="mk-fabric" />
    {k.draft.edges.map(([a, b], i) => (
      <line
        key={i}
        x1={k.draft.home[a]!.x}
        y1={k.draft.home[a]!.y}
        x2={k.draft.home[b]!.x}
        y2={k.draft.home[b]!.y}
        className="mk-thread"
      />
    ))}
    {k.draft.home.map((p, i) => (
      <circle key={i} cx={p.x} cy={p.y} r={0.024} className="mk-dot" />
    ))}
  </svg>
);

type Props = {
  api: UnwindApi;
  hidden: boolean;
  onClose: () => void;
  onTest: (knot: BuiltKnot) => void;
};

export const ModTools = ({ api, hidden, onClose, onTest }: Props) => {
  const [tab, setTab] = useState<'queue' | 'makers' | 'judges'>('queue');
  const [judge, setJudge] = useState<JudgeCodeResponse | null>(null);
  const [newCode, setNewCode] = useState('');
  const [queue, setQueue] = useState<PendingKnot[] | null>(null);
  const [makers, setMakers] = useState<MakersResponse['makers'] | null>(null);
  const [open, setOpen] = useState<PendingKnot | null>(null);
  const [answer, setAnswer] = useState('');
  const [aliases, setAliases] = useState('');
  const [close, setClose] = useState('');
  const [reason, setReason] = useState('');
  // Rejecting is two taps: the first asks for an optional reason.
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [newMaker, setNewMaker] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void api
      .modQueue()
      .then((r) => !cancelled && setQueue(r.pending))
      .catch(() => !cancelled && setQueue([]));
    void api
      .makers()
      .then((r) => !cancelled && setMakers(r.makers))
      .catch(() => !cancelled && setMakers([]));
    void api
      .judgeCode()
      .then((r) => !cancelled && setJudge(r))
      .catch(() => !cancelled && setJudge({ code: null, judges: [] }));
    return () => {
      cancelled = true;
    };
  }, [api, version]);

  const review = (k: PendingKnot) => {
    audio.swish();
    setOpen(k);
    setAnswer(k.draft.answer);
    setAliases(k.draft.aliases.join(', '));
    setClose(k.draft.close.join(', '));
    setReason('');
    setRejecting(false);
    setNote(null);
  };
  const decide = async (action: 'approve' | 'reject') => {
    if (!open || busy) return;
    setBusy(true);
    try {
      await api.modDecide({
        id: open.id,
        action,
        answer: answer.trim().toLowerCase(),
        aliases: list(aliases),
        close: list(close),
        ...(action === 'reject' && reason ? { reason } : {}),
      });
      setNote(
        action === 'approve'
          ? `Approved. "${answer.trim()}" by u/${open.creator} is now a community knot.`
          : `Rejected. u/${open.creator} will be told why.`
      );
      if (action === 'approve') audio.milestone();
      else audio.tap();
      setOpen(null);
      setVersion((v) => v + 1);
    } catch {
      setNote('That did not go through. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const changeMaker = async (username: string, add: boolean) => {
    const u = username.replace(/^u\//, '').trim();
    if (!u) return;
    audio.tap();
    try {
      const r = await api.setMaker({ username: u, add });
      setMakers(r.makers);
      setNewMaker('');
    } catch {
      setNote('Could not update the makers list.');
    }
  };

  const saveCode = async (code: string) => {
    audio.tap();
    try {
      const r = await api.setJudgeCode(code.trim());
      setJudge(r);
      setNewCode('');
      setNote(r.code ? `Judges' pass code is now ${r.code}.` : "Judges' pass is off.");
    } catch {
      setNote('Use 4 to 32 letters, digits or dashes.');
    }
  };

  return (
    <div
      className="maker mod"
      hidden={hidden}
      role="dialog"
      aria-label="Moderator tools"
    >
      <header className="maker-head">
        <div>
          <small>Moderator tools</small>
          <strong>
            {open ? 'Review' : tab === 'queue' ? 'Knot queue' : tab === 'makers' ? 'Knot makers' : 'Judges'}
          </strong>
        </div>
        {open ? (
          <button className="icon-btn mod-back" aria-label="Back to the queue" onClick={() => setOpen(null)}>
            <ChevronLeftIcon />
          </button>
        ) : (
          <span />
        )}
        <button
          className="icon-btn"
          aria-label="Close moderator tools"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </header>

      {!open && (
        <div
          className="seg mod-tabs"
          role="tablist"
          aria-label="Moderator tools"
        >
          <button
            role="tab"
            aria-selected={tab === 'queue'}
            className={tab === 'queue' ? 'is-on' : ''}
            onClick={() => setTab('queue')}
          >
            Queue{queue && queue.length ? ` (${queue.length})` : ''}
          </button>
          <button
            role="tab"
            aria-selected={tab === 'makers'}
            className={tab === 'makers' ? 'is-on' : ''}
            onClick={() => setTab('makers')}
          >
            Makers
          </button>
          <button
            role="tab"
            aria-selected={tab === 'judges'}
            className={tab === 'judges' ? 'is-on' : ''}
            onClick={() => setTab('judges')}
          >
            Judges
          </button>
        </div>
      )}

      {note && (
        <p className="mod-note" role="status">
          {note}
        </p>
      )}

      {!open && tab === 'queue' && (
        <section className="maker-body mod-panel">
          {!queue && <p className="body is-muted">Loading</p>}
          {queue && queue.length === 0 && (
            <div className="mod-empty">
              <Mascot mood="sleepy" size={84} />
              <p className="body is-muted">
                Nothing waiting. New knots from makers will appear here.
              </p>
            </div>
          )}
          {queue && queue.length > 0 && (
            <ol className="mod-list">
              {queue.map((k) => (
                <li key={k.id}>
                  <button className="mod-row" onClick={() => review(k)}>
                    <Thumb k={k} size={52} />
                    <span className="mod-row-text">
                      <b>{k.draft.answer}</b>
                      <small>
                        u/{k.creator} <span aria-hidden="true">/</span>{' '}
                        {k.draft.home.length} dots{' '}
                        <span aria-hidden="true">/</span> {ago(k.submittedAt)}
                      </small>
                    </span>
                    <span className="mod-row-go">Review</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {open && (
        <section className="maker-body mod-panel mod-review">
          <Thumb k={open} size={140} />
          <p className="maker-summary">
            by u/{open.creator} <span aria-hidden="true">/</span> solved by its
            maker in {open.selfSolveMoves} moves
          </p>
          <label className="field">
            <span>Answer</span>
            <input
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              maxLength={24}
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span>Other answers</span>
            <input
              value={aliases}
              onChange={(e) => setAliases(e.target.value)}
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span>Close guesses</span>
            <input
              value={close}
              onChange={(e) => setClose(e.target.value)}
              autoComplete="off"
            />
          </label>
          <button
            className="btn is-secondary is-wide"
            onClick={() =>
              onTest(
                buildKnot({
                  ...open.draft,
                  answer: answer.trim().toLowerCase() || open.draft.answer,
                  aliases: list(aliases),
                  close: list(close),
                })
              )
            }
          >
            Play-test it
          </button>
          {rejecting && (
            <label className="field">
              <span>Why? (optional, sent to the maker)</span>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Too hard to recognise"
                autoComplete="off"
                autoFocus
              />
            </label>
          )}
          <div className="actions">
            <button
              className="btn is-secondary"
              disabled={busy}
              onClick={() =>
                rejecting ? void decide('reject') : setRejecting(true)
              }
            >
              {rejecting ? 'Send rejection' : 'Reject'}
            </button>
            <button
              className="btn is-primary"
              disabled={busy || answer.trim().length < 2}
              onClick={() => void decide('approve')}
            >
              Approve
            </button>
          </div>
        </section>
      )}

      {!open && tab === 'makers' && (
        <section className="maker-body mod-panel">
          <form
            className="mod-add"
            onSubmit={(e) => {
              e.preventDefault();
              void changeMaker(newMaker, true);
            }}
          >
            <label className="field">
              <span>Let someone make knots</span>
              <input
                value={newMaker}
                onChange={(e) => setNewMaker(e.target.value)}
                placeholder="u/username"
                autoComplete="off"
              />
            </label>
            <button
              className="btn is-primary"
              type="submit"
              disabled={!newMaker.trim()}
            >
              Add
            </button>
          </form>
          {!makers && <p className="body is-muted">Loading</p>}
          {makers && (
            <ol className="mod-list">
              {makers.map((m) => (
                <li key={m.username} className="mod-maker">
                  <span className="lb-avatar" aria-hidden="true">
                    {m.username.charAt(0).toUpperCase()}
                  </span>
                  <span className="mod-row-text">
                    <b>u/{m.username}</b>
                    <small>
                      {m.knots === 1
                        ? '1 knot approved'
                        : `${m.knots} knots approved`}{' '}
                      <span aria-hidden="true">/</span> since {m.approvedAt}
                    </small>
                  </span>
                  <button
                    className="btn is-text"
                    onClick={() => void changeMaker(m.username, false)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {!open && tab === 'judges' && (
        <section className="maker-body mod-panel">
          <p className="body">
            Judges who type this code in Settings can play every drawing in the knot library, unranked.
            Moderators always can. Put the code in the hackathon submission.
          </p>
          <p className="mod-code">
            {judge === null ? 'Loading' : judge.code ? <b>{judge.code}</b> : 'No pass code set'}
          </p>
          <form
            className="mod-add"
            onSubmit={(e) => {
              e.preventDefault();
              void saveCode(newCode);
            }}
          >
            <label className="field">
              <span>{judge?.code ? 'Change the code' : 'Set a code'}</span>
              <input
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="e.g. UNWIND-JUDGE-26"
                autoComplete="off"
                maxLength={32}
              />
            </label>
            <button className="btn is-primary" type="submit" disabled={newCode.trim().length < 4}>
              Save
            </button>
          </form>
          {judge?.code && (
            <button className="btn is-text" onClick={() => void saveCode('')}>
              Turn the pass off
            </button>
          )}
          {judge && judge.judges.length > 0 && (
            <ol className="mod-list">
              {judge.judges.map((name) => (
                <li key={name} className="mod-maker">
                  <span className="lb-avatar" aria-hidden="true">
                    {name.charAt(0).toUpperCase()}
                  </span>
                  <span className="mod-row-text">
                    <b>u/{name}</b>
                    <small>has the library</small>
                  </span>
                  <span />
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
};
