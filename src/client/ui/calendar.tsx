// Calendar of past knots. One job: pick a day and play it. Never shows an answer.

import { useEffect, useMemo, useState } from 'react';
import type { ArchiveDay, ArchiveResponse, CommunityResponse } from '../../shared/api';
import { Silhouette } from './panels';
import { Pager, useFitRows } from './fit';
import type { UnwindApi } from '../net/api';
import { byName, formatDate } from './format';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from './icons';
import { Mascot } from './Mascot';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const monthLabel = (ym: string) =>
  new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const shiftMonth = (ym: string, by: number) => {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

const shortDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
const weekLetter = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'narrow',
    timeZone: 'UTC',
  });

/** Every solved knot becomes a little constellation: its picture as stars and faint lines. */
const Sky = ({ data }: { data: ArchiveResponse }) => {
  // As many recent constellations as fit (rows of three); no scrolling.
  const rows = typeof window !== 'undefined' && window.innerHeight < 760 ? 2 : 3;
  const all = data.days.filter((d) => d.constellation).reverse();
  const solved = all.slice(0, rows * 3);
  const week = data.days.slice(-7);
  return (
    <div className="sky">
      <div className="sky-head">
        <Mascot mood={data.streak > 0 ? 'happy' : 'sleepy'} size={58} />
        <div>
          <b>
            {data.streak === 1 ? '1 day streak' : `${data.streak} day streak`}
          </b>
          <small>Every knot you solve becomes a star picture.</small>
        </div>
      </div>
      <div className="sky-week" aria-label="This week">
        {week.map((d) => (
          <span
            key={d.date}
            className={`${d.status === 'solved' ? 'is-on' : ''} ${d.date === data.today ? 'is-today' : ''}`}
            aria-label={`${formatDate(d.date)}: ${d.status === 'solved' ? 'solved' : 'not solved'}`}
          >
            {weekLetter(d.date)}
          </span>
        ))}
      </div>
      <div className="sky-field">
        {solved.length === 0 && (
          <p className="sky-empty">Solve a knot to light your first stars.</p>
        )}
        {solved.map((d, n) => {
          const c = d.constellation!;
          return (
            <figure key={d.date} className="sky-star">
              <svg viewBox="0 0 1 1" aria-hidden="true">
                {c.lines.map(([a, b], i) => (
                  <line
                    key={i}
                    x1={c.stars[a]!.x}
                    y1={c.stars[a]!.y}
                    x2={c.stars[b]!.x}
                    y2={c.stars[b]!.y}
                  />
                ))}
                {c.stars.map((p, i) => (
                  <circle key={`h${i}`} className="halo" cx={p.x} cy={p.y} r={i % 3 === 0 ? 0.06 : 0.045} />
                ))}
                {c.stars.map((p, i) => (
                  <circle
                    key={i}
                    className={(i + n) % 4 === 0 ? 'is-twinkle' : undefined}
                    cx={p.x}
                    cy={p.y}
                    r={i % 3 === 0 ? 0.026 : 0.018}
                    style={(i + n) % 4 === 0 ? { animationDelay: `${((i * 37 + n * 11) % 29) / 10}s` } : undefined}
                  />
                ))}
              </svg>
              <figcaption>
                No. {d.number} <span aria-hidden="true">/</span>{' '}
                {shortDay(d.date)}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
};

/** Approved knots made by the community. Shows the maker and the crowd, never the picture. */
const CommunityList = ({ api, busy, onPick }: { api: UnwindApi; busy: boolean; onPick: (knotId: string) => void }) => {
  const [sort, setSort] = useState<'top' | 'new'>('top');
  const [list, setList] = useState<CommunityResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const per = useFitRows(62, 340, 3, 8);
  const [page, setPage] = useState(0);
  useEffect(() => {
    let cancelled = false;
    api
      .community(sort)
      .then((r) => !cancelled && setList(r))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [api, sort]);
  return (
    <div className="community">
      <div className="seg is-small" role="tablist" aria-label="Sort">
        {(['top', 'new'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={sort === s} className={sort === s ? 'is-on' : ''} onClick={() => (setSort(s), setPage(0))}>
            {s === 'top' ? 'Top' : 'New'}
          </button>
        ))}
      </div>
      <p className="body is-muted cal-note">Knots drawn by approved makers. Each one has its own leaderboard.</p>
      {failed && <p className="body is-muted lb-empty">Could not load community knots.</p>}
      {!failed && !list && <p className="body is-muted lb-empty">Loading</p>}
      {list && (
        <ol className="community-list">
          {list.knots.slice(page * per, page * per + per).map((k, i) => (
            <li key={k.knotId} className="community-row" style={{ animationDelay: `${i * 40}ms` }}>
              <Silhouette shapes={k.silhouette} />
              <span className="community-text">
                <b>{byName(k.creator)}</b>
                <small>
                  {k.solvers.toLocaleString('en-US')} solved <span aria-hidden="true">/</span> {k.upvotes.toLocaleString('en-US')} upvotes
                </small>
              </span>
              <button className={`btn ${k.status === 'solved' ? 'is-secondary' : 'is-primary'}`} disabled={busy} onClick={() => onPick(k.knotId)}>
                {k.status === 'solved' ? 'Replay' : 'Play'}
              </button>
            </li>
          ))}
        </ol>
      )}
      {list && <Pager page={page} per={per} total={list.knots.length} onPage={setPage} />}
    </div>
  );
};

const statusText = (d: ArchiveDay) =>
  d.status === 'solved'
    ? d.score !== null
      ? `Solved, ${d.score} points`
      : 'Solved, untimed'
    : d.status === 'played'
      ? 'Started, not finished'
      : 'Not played yet';

type CalendarSheetProps = {
  api: UnwindApi;
  /** Date of the knot on screen now. */
  current: string;
  onPick: (date: string) => void;
  /** Open a community knot. */
  onPickCommunity: (knotId: string) => void;
  onClose: () => void;
  busy: boolean;
};

export const CalendarSheet = ({
  api,
  current,
  onPick,
  onPickCommunity,
  onClose,
  busy,
}: CalendarSheetProps) => {
  const [data, setData] = useState<ArchiveResponse | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [month, setMonth] = useState(() => current.slice(0, 7));
  const [selected, setSelected] = useState(current);
  const [tab, setTab] = useState<'calendar' | 'sky' | 'community'>('calendar');

  useEffect(() => {
    let cancelled = false;
    api
      .archive()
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
  }, [api, version]);

  const byDate = useMemo(
    () => new Map((data?.days ?? []).map((d) => [d.date, d])),
    [data]
  );
  const first = data?.days[0]?.date.slice(0, 7) ?? month;
  const last = data?.today.slice(0, 7) ?? month;

  // Grid cells for the month: leading blanks, then each day.
  const cells = useMemo(() => {
    const [y, m] = month.split('-').map(Number) as [number, number];
    const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const out: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d++)
      out.push(`${month}-${String(d).padStart(2, '0')}`);
    return out;
  }, [month]);

  const pick = byDate.get(selected) ?? null;
  const isCurrent = pick?.date === current;
  const isToday = pick?.date === data?.today;

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet is-cal" role="dialog" aria-labelledby="cal-title">
        <button
          className="icon-btn sheet-close"
          aria-label="Close"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
        <h2 id="cal-title">{tab === 'sky' ? 'Your sky' : tab === 'community' ? 'Community knots' : 'Past knots'}</h2>
        <div className="seg" role="tablist" aria-label="View">
          <button
            role="tab"
            aria-selected={tab === 'calendar'}
            className={tab === 'calendar' ? 'is-on' : ''}
            onClick={() => setTab('calendar')}
          >
            Calendar
          </button>
          <button
            role="tab"
            aria-selected={tab === 'sky'}
            className={tab === 'sky' ? 'is-on' : ''}
            onClick={() => setTab('sky')}
          >
            Your sky
          </button>
          <button
            role="tab"
            aria-selected={tab === 'community'}
            className={tab === 'community' ? 'is-on' : ''}
            onClick={() => setTab('community')}
          >
            Community
          </button>
        </div>
        {tab === 'community' ? (
          <CommunityList api={api} busy={busy} onPick={onPickCommunity} />
        ) : tab === 'sky' ? (
          data ? (
            <Sky data={data} />
          ) : (
            <p className="body is-muted lb-empty">
              {error ? 'Could not load your sky.' : 'Loading'}
            </p>
          )
        ) : (
          <div className="cal-body">
            <p className="body is-muted cal-note">
              Play any day you missed. Your streak stays safe.
            </p>

            <div className="cal-head">
              <button
                className="icon-btn is-quiet"
                aria-label="Previous month"
                disabled={month <= first}
                onClick={() => setMonth(shiftMonth(month, -1))}
              >
                <ChevronLeftIcon />
              </button>
              <strong aria-live="polite">{monthLabel(month)}</strong>
              <button
                className="icon-btn is-quiet"
                aria-label="Next month"
                disabled={month >= last}
                onClick={() => setMonth(shiftMonth(month, 1))}
              >
                <ChevronRightIcon />
              </button>
            </div>

            {error ? (
              <p className="body is-muted lb-empty">
                Could not load past knots.{' '}
                <button
                  className="btn is-text"
                  onClick={() => setVersion((v) => v + 1)}
                >
                  Try again
                </button>
              </p>
            ) : (
              <div
                className={`cal-grid ${data ? '' : 'is-loading'}`}
                role="grid"
                aria-label={monthLabel(month)}
              >
                {WEEKDAYS.map((w, i) => (
                  <span
                    key={`w${i}`}
                    className="cal-weekday"
                    aria-hidden="true"
                  >
                    {w}
                  </span>
                ))}
                {cells.map((date, i) => {
                  if (!date) return <span key={`b${i}`} />;
                  const day = byDate.get(date);
                  const n = Number(date.slice(8));
                  if (!day) {
                    return (
                      <span
                        key={date}
                        className="cal-day is-empty"
                        aria-hidden="true"
                      >
                        {n}
                      </span>
                    );
                  }
                  const cls = [
                    'cal-day',
                    `is-${day.status}`,
                    date === data?.today ? 'is-today' : '',
                    date === selected ? 'is-selected' : '',
                  ].join(' ');
                  return (
                    <button
                      key={date}
                      className={cls}
                      aria-label={`${formatDate(date)}, Knot No. ${day.number}, ${statusText(day)}`}
                      aria-pressed={date === selected}
                      onClick={() => setSelected(date)}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            )}

            {pick && (
              <div className="cal-detail">
                <div className="cal-detail-text">
                  <b>Knot No. {pick.number}</b>
                  <small>
                    {isToday ? 'Today' : formatDate(pick.date)}{' '}
                    <span aria-hidden="true">/</span> {byName(pick.creator)}
                  </small>
                  <small>{statusText(pick)}</small>
                </div>
                <button
                  className="btn is-primary"
                  disabled={isCurrent || busy}
                  onClick={() => onPick(pick.date)}
                >
                  {isCurrent
                    ? 'Showing'
                    : pick.status === 'solved'
                      ? 'Replay'
                      : 'Play'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
