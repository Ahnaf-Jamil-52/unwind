// Wrong-guess wall: today's funniest wrong guesses, shown only after you finish. One upvote a day.

import { useEffect, useState } from 'react';
import type { WallResponse } from '../../shared/api';
import type { UnwindApi } from '../net/api';
import { audio } from '../audio/engine';
import { CloseIcon, UpvoteIcon } from './icons';
import { Pager, useFitRows } from './fit';

type WallSheetProps = { api: UnwindApi; knotId: string; onClose: () => void };

export const WallSheet = ({ api, knotId, onClose }: WallSheetProps) => {
  const [data, setData] = useState<WallResponse | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const per = useFitRows(68, 250, 3, 8);
  const [page, setPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .wall(knotId)
      .then((res) => !cancelled && setData(res))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [api, knotId]);

  const vote = async (guess: string) => {
    if (!data || data.votedFor || busy) return;
    setBusy(true);
    audio.tap();
    try {
      setData(await api.voteWall(knotId, guess));
      audio.chime();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet is-tall is-wall" role="dialog" aria-labelledby="wall-title">
        <button className="icon-btn sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 id="wall-title">Wrong-guess wall</h2>
        <p className="body is-muted">{data?.votedFor ? 'Thanks for your vote. Come back tomorrow for a new wall.' : "Today's best wrong guesses. Upvote your favourite, once a day."}</p>
        <div className="lb-list-wrap">
          {error && <p className="body is-muted lb-empty">Could not load the wall.</p>}
          {!error && !data && <p className="body is-muted lb-empty">Loading</p>}
          {data && data.entries.length === 0 && <p className="body is-muted lb-empty">No wrong guesses yet. Everyone got it!</p>}
          {data && (
            <ol className="wall-list">
              {data.entries.slice(page * per, page * per + per).map((e, i) => {
                const voted = data.votedFor === e.guess;
                return (
                  <li key={e.guess} className={`wall-row ${voted ? 'is-voted' : ''}`} style={{ animationDelay: `${i * 40}ms` }}>
                    <span className="wall-guess">
                      <b>"{e.guess}"</b>
                      <small>
                        {e.count === 1 ? '1 player' : `${e.count.toLocaleString('en-US')} players`}
                        {e.mine && <span className="wall-mine">you</span>}
                      </small>
                    </span>
                    <button
                      className="wall-vote"
                      aria-label={voted ? `You upvoted "${e.guess}"` : `Upvote "${e.guess}"`}
                      aria-pressed={voted}
                      disabled={!!data.votedFor || busy}
                      onClick={() => void vote(e.guess)}
                    >
                      <UpvoteIcon filled={voted} />
                      <span>{e.votes.toLocaleString('en-US')}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {data && <Pager page={page} per={per} total={data.entries.length} onPage={setPage} />}
        </div>
      </div>
    </>
  );
};
