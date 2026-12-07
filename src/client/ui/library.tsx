// Knot library: every drawing, playable unranked, for moderators and hackathon judges.
// Players never see it: they get one ranked knot a day. Played drawings are remembered on this device.

import { useEffect, useMemo, useState } from 'react';
import type { LibraryKnot } from '../../shared/api';
import { SHELVES, type Shelf } from '../../shared/shelves';
import type { UnwindApi } from '../net/api';
import { audio } from '../audio/engine';
import { roomFor } from '../theme/rooms';
import { CloseIcon } from './icons';

const PLAYED_KEY = 'unwind-library-played';

export type PlayedInfo = { moves: number; score: number | null; at: string };

export const readPlayed = (): Record<string, PlayedInfo> => {
  try {
    return JSON.parse(localStorage.getItem(PLAYED_KEY) ?? '{}') as Record<string, PlayedInfo>;
  } catch {
    return {};
  }
};

export const markPlayed = (id: string, info: Omit<PlayedInfo, 'at'>): void => {
  const all = readPlayed();
  all[id] = { ...info, at: new Date().toISOString().slice(0, 10) };
  try {
    localStorage.setItem(PLAYED_KEY, JSON.stringify(all));
  } catch {
    // storage full or blocked: the library still works, it just forgets
  }
};

/** Rough difficulty from the number of pins a player has to place. */
export const levelOf = (k: Pick<LibraryKnot, 'home' | 'anchors'>): 'Easy' | 'Medium' | 'Hard' => {
  const free = k.home.length - k.anchors.length;
  return free <= 9 ? 'Easy' : free <= 14 ? 'Medium' : 'Hard';
};

/** Relative luminance of a #rrggbb colour, 0 (black) to 1 (white). */
const lum = (hex: string): number => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  if (Number.isNaN(n)) return 1;
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

const shelfName = (id: Shelf) => SHELVES.find((x) => x.id === id)?.label ?? 'Library';

/** The finished picture as a small drawing (outline threads only), on its room's fabric. */
const Thumb = ({ k }: { k: LibraryKnot }) => {
  const room = roomFor(k);
  const ink = lum(room.fabric) < 0.45 ? '#F4EBDD' : room.stitch;
  const S = 64;
  const lines = k.edges
    .map(([a, b], i) => (k.edgeKinds[i] === 'outline' ? `M${(k.home[a]!.x * S).toFixed(1)} ${(k.home[a]!.y * S).toFixed(1)}L${(k.home[b]!.x * S).toFixed(1)} ${(k.home[b]!.y * S).toFixed(1)}` : ''))
    .join('');
  return (
    <svg className="lib-thumb" viewBox={`0 0 ${S} ${S}`} aria-hidden="true">
      <circle cx={S / 2} cy={S / 2} r={S * 0.47} fill={room.fabric} />
      <path d={lines} stroke={ink} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </svg>
  );
};

type Filter = 'all' | 'new' | 'played';

type LibrarySheetProps = {
  api: UnwindApi;
  /** Bumped after each library round so ticks refresh. */
  played: Record<string, PlayedInfo>;
  onPlay: (k: LibraryKnot, list: LibraryKnot[]) => void;
  onClose: () => void;
};

export const LibrarySheet = ({ api, played, onPlay, onClose }: LibrarySheetProps) => {
  const [knots, setKnots] = useState<LibraryKnot[] | null>(null);
  const [error, setError] = useState(false);
  const [shelf, setShelf] = useState<Shelf | 'all'>('all');
  const [filter, setFilter] = useState<Filter>('all');
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .library()
      .then((res) => !cancelled && setKnots(res.knots))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [api]);

  const shown = useMemo(
    () =>
      (knots ?? []).filter(
        (k) => (shelf === 'all' || k.shelf === shelf) && (filter === 'all' || (filter === 'played') === Boolean(played[k.id])),
      ),
    [knots, shelf, filter, played],
  );
  const doneCount = knots ? knots.filter((k) => played[k.id]).length : 0;

  const surprise = () => {
    if (!knots?.length) return;
    const fresh = knots.filter((k) => !played[k.id]);
    const pool = fresh.length ? fresh : knots;
    onPlay(pool[Math.floor(Math.random() * pool.length)]!, knots);
  };

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet is-tall is-library" role="dialog" aria-labelledby="lib-title">
        <button className="icon-btn sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 id="lib-title">Knot library</h2>
        <p className="body is-muted">
          {knots ? `${knots.length} drawings, ${doneCount} played. Practice rounds: no leaderboard, no streak.` : 'Every drawing, unranked.'}
        </p>
        <div className="chips lib-shelves" role="tablist" aria-label="Shelves">
          {[{ id: 'all' as const, label: 'All' }, ...SHELVES].map((s) => (
            <button key={s.id} role="tab" aria-selected={shelf === s.id} className={shelf === s.id ? 'is-on' : ''} onClick={() => (audio.tap(0.12), setShelf(s.id))}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="lib-tools">
          <div className="seg is-small" role="tablist" aria-label="Filter">
            {(['all', 'new', 'played'] as Filter[]).map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'is-on' : ''} onClick={() => setFilter(f)}>
                {f === 'all' ? 'All' : f === 'new' ? 'Not played' : 'Played'}
              </button>
            ))}
          </div>
          <label className="lib-reveal">
            <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show pictures
          </label>
        </div>
        <div className="lib-grid-wrap">
          {error && <p className="body is-muted lb-empty">Could not load the library.</p>}
          {!error && !knots && <p className="body is-muted lb-empty">Loading</p>}
          {knots && shown.length === 0 && <p className="body is-muted lb-empty">Nothing here yet.</p>}
          <ul className="lib-grid">
            {shown.map((k) => {
              const p = played[k.id];
              const open = reveal || Boolean(p);
              return (
                <li key={k.id}>
                  <button className={`lib-tile ${p ? 'is-played' : ''}`} onClick={() => onPlay(k, knots ?? [])} aria-label={`Play library knot ${k.number}${open ? `, ${k.answer}` : ''}`}>
                    {open ? <Thumb k={k} /> : <span className="lib-num">{k.number}</span>}
                    <span className="lib-name">{open ? k.answer : shelfName(k.shelf)}</span>
                    <span className="lib-meta">
                      {levelOf(k)} / {k.home.length - k.anchors.length} pins
                    </span>
                    {p && <span className="lib-check" aria-label="Played">{p.score !== null ? p.score : `${p.moves} moves`}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="sheet-row">
          <button className="btn is-primary is-wide" disabled={!knots?.length} onClick={() => (audio.swish(), surprise())}>
            Surprise me
          </button>
        </div>
      </div>
    </>
  );
};
