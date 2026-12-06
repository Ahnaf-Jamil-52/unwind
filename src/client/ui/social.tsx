// Share and leaderboard sheets. Minimal: one job per sheet, the ocean accent only on the main action.

import { useCallback, useEffect, useState } from 'react';
import type { InitResponse, LeaderEntry, LeaderboardPeriod, LeaderboardResponse, LeaderboardScope, ScoreBreakdown } from '../../shared/api';
import type { UnwindApi } from '../net/api';
import { pct, shareLine } from './format';
import { useState as useLocalState } from 'react';
import { CloseIcon, EyeOffIcon, UserCheckIcon, UserPlusIcon } from './icons';
import { Pager, useFitRows } from './fit';

// ---------- Share ----------

/** A spoiler-free picture of your round: a thread that starts tangled and runs straight,
 *  with a pin where you called it. Never shows the hidden drawing. */
const ShareThread = ({ calledAtP }: { calledAtP: number | null }) => {
  const W = 300;
  const H = 64;
  const mid = H / 2;
  // Tangled scribble on the left that relaxes into a straight line.
  const pts: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const x = 8 + u * (W - 16);
    const amp = Math.max(0, 1 - u * 1.6) * 20;
    const y = mid + Math.sin(u * 46) * amp * Math.cos(u * 13) + Math.sin(u * 23 + 1) * amp * 0.5;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const pinX = calledAtP === null ? null : 8 + calledAtP * (W - 16);
  return (
    <svg className="share-thread" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" stroke="var(--text)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pinX !== null && (
        <>
          <line x1={pinX} x2={pinX} y1={mid - 18} y2={mid} stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray="2 3" />
          <circle cx={pinX} cy={mid - 20} r="6" fill="var(--accent-card)" />
        </>
      )}
      <circle cx={W - 8} cy={mid} r="5" fill="var(--accent-card)" />
    </svg>
  );
};

type ShareSheetProps = {
  init: InitResponse;
  score: ScoreBreakdown;
  isMock: boolean;
  onPost: () => Promise<boolean>;
  onChallenge: () => void;
  onClose: () => void;
  say: (text: string, kind?: 'good' | 'bad' | 'info') => void;
};

export const ShareSheet = ({ init, score, onPost, onChallenge, onClose, say }: ShareSheetProps) => {
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const line = shareLine(init.knot.number, score);
  const link = `https://www.reddit.com/comments/${init.postId.replace(/^t3_/, '')}`;
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      say(`${what} copied`, 'good');
    } catch {
      say('Copy is not available here', 'bad');
    }
  };
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet is-share" role="dialog" aria-labelledby="share-title">
        <button className="icon-btn sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 id="share-title">Share your knot</h2>
        <p className="body is-muted with-icon">
          <EyeOffIcon size={16} /> Spoiler free. Nobody sees the picture.
        </p>
        <div className="share-card">
          <p className="meta">unwind No. {init.knot.number}</p>
          <p className="share-score">
            {score.total}
            <span>points</span>
          </p>
          <ShareThread calledAtP={score.calledAtP} />
          <p className="meta">
            {score.calledAtP !== null ? `Called it at ${pct(score.calledAtP)}` : 'No guess'} <span aria-hidden="true">/</span> {score.moves} moves
          </p>
        </div>
        <div className="share-actions">
          <button className="btn is-primary is-wide" onClick={onChallenge}>
            Challenge a friend
          </button>
          <button
            className="btn is-secondary is-wide"
            disabled={posting || posted}
            onClick={async () => {
              setPosting(true);
              const ok = await onPost();
              setPosting(false);
              if (ok) setPosted(true);
            }}
          >
            {posted ? 'Posted' : 'Post as a comment'}
          </button>
          <div className="share-row">
            <button className="btn is-secondary" onClick={() => void copy(line, 'Result')}>
              Copy result
            </button>
            <button className="btn is-secondary" onClick={() => void copy(link, 'Link')}>
              Copy link
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

// ---------- Leaderboard ----------

const SCOPES: { key: LeaderboardScope; label: string }[] = [
  { key: 'everyone', label: 'Everyone' },
  { key: 'community', label: 'Community' },
  { key: 'friends', label: 'Friends' },
];

/** Reddit avatar when the player has one; their initial otherwise (or if the image fails). */
const Avatar = ({ e }: { e: LeaderEntry }) => {
  const [failed, setFailed] = useLocalState(false);
  if (e.avatarUrl && !failed) {
    return <img className="lb-avatar is-img" src={e.avatarUrl} alt="" loading="lazy" onError={() => setFailed(true)} />;
  }
  return (
    <span className="lb-avatar" aria-hidden="true">
      {e.username.charAt(0).toUpperCase()}
    </span>
  );
};

const Row = ({ e, period, onToggle }: { e: LeaderEntry; period: LeaderboardPeriod; onToggle: (e: LeaderEntry) => void }) => (
  <li className={`lb-row ${e.isMe ? 'is-me' : ''} ${e.rank <= 3 ? 'is-top' : ''}`}>
    <span className="lb-rank">{e.rank}</span>
    <Avatar e={e} />
    <span className="lb-name">
      <b>{e.isMe ? 'You' : `u/${e.username}`}</b>
      <small>
        {period === 'today'
          ? e.calledAtP !== null
            ? `Called at ${pct(e.calledAtP)}`
            : 'No guess'
          : `${e.moves} knots, ${e.streak} day streak`}
      </small>
    </span>
    <span className="lb-score">{e.score.toLocaleString('en-US')}</span>
    {e.isMe ? (
      <span className="lb-friend-slot" aria-hidden="true" />
    ) : (
      <button
        className={`lb-friend ${e.isFriend ? 'is-on' : ''}`}
        aria-label={e.isFriend ? `Remove u/${e.username} from friends` : `Add u/${e.username} as a friend`}
        aria-pressed={e.isFriend}
        onClick={() => onToggle(e)}
      >
        {e.isFriend ? <UserCheckIcon size={18} /> : <UserPlusIcon size={18} />}
      </button>
    )}
  </li>
);

type LeaderboardSheetProps = { api: UnwindApi; init: InitResponse; onClose: () => void };

export const LeaderboardSheet = ({ api, init, onClose }: LeaderboardSheetProps) => {
  const [scope, setScope] = useState<LeaderboardScope>('everyone');
  const [period, setPeriod] = useState<LeaderboardPeriod>('today');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState(false);

  const [version, setVersion] = useState(0);
  // Rows that fit the sheet; the rest are a page away (no scrolling).
  const per = useFitRows(50, 330, 3, 10);
  const [lbPage, setLbPage] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    api
      .leaderboard({ knotId: init.knot.id, scope, period })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [api, init.knot.id, scope, period, version]);

  const toggle = async (e: LeaderEntry) => {
    await api.setFriend({ username: e.username, add: !e.isFriend });
    reload();
  };

  const shown = data ? data.entries.slice(lbPage * per, lbPage * per + per) : [];
  const meVisible = data?.me && shown.some((e) => e.isMe);
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet is-tall is-lb" role="dialog" aria-labelledby="lb-title">
        <button className="icon-btn sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 id="lb-title">Leaderboard</h2>
        <p className="body is-muted">
          Knot No. {init.knot.number}
          {data && scope === 'community' ? ` / r/${data.community}` : ''}
          {data && scope !== 'friends' ? ` / ${data.total.toLocaleString('en-US')} players` : ''}
        </p>
        <div className="seg" role="tablist" aria-label="Who">
          {SCOPES.map((s) => (
            <button key={s.key} role="tab" aria-selected={scope === s.key} className={scope === s.key ? 'is-on' : ''} onClick={() => (setScope(s.key), setLbPage(0))}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="seg is-small" role="tablist" aria-label="When">
          {(['today', 'all'] as const).map((p) => (
            <button key={p} role="tab" aria-selected={period === p} className={period === p ? 'is-on' : ''} onClick={() => (setPeriod(p), setLbPage(0))}>
              {p === 'today' ? 'Today' : 'All time'}
            </button>
          ))}
        </div>
        <div className="lb-list-wrap">
          {error && (
            <p className="body is-muted lb-empty">
              Could not load the leaderboard.{' '}
              <button className="btn is-text" onClick={reload}>
                Try again
              </button>
            </p>
          )}
          {!error && !data && <p className="body is-muted lb-empty">Loading</p>}
          {data && scope === 'friends' && data.entries.filter((e) => !e.isMe).length === 0 && (
            <p className="body is-muted lb-empty">No friends yet. Tap Add next to anyone on the other boards.</p>
          )}
          {data && (
            <ol className="lb-list">
              {shown.map((e) => (
                <Row key={e.username} e={e} period={period} onToggle={(x) => void toggle(x)} />
              ))}
            </ol>
          )}
          {data && <Pager page={lbPage} per={per} total={data.entries.length} onPage={setLbPage} />}
        </div>
        {data?.me && !meVisible && (
          <ol className="lb-list is-me-pinned">
            <Row e={data.me} period={period} onToggle={() => undefined} />
          </ol>
        )}
        {data && !data.me && <p className="meta is-center">Finish today's knot to join the board.</p>}
      </div>
    </>
  );
};
