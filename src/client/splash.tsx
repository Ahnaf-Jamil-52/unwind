import './fonts';
import './styles/unwind.css';

import { StrictMode, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import type { InitResponse } from '../shared/api';
import { KnotGame } from './game/engine';
import { connectApi, type UnwindApi } from './net/api';
import { applyTheme, preferredTheme, THEMES } from './theme/tokens';
import { applyRoom, roomFor } from './theme/rooms';
import { Board } from './ui/Board';
import { Lockup } from './ui/Brand';
import { SpoolIcon } from './ui/icons';
import { formatDate } from './ui/format';

// Must run synchronously inside the click so Reddit treats it as a trusted gesture.
const openGame = (e: MouseEvent, api: UnwindApi) => {
  if (api.isMock) {
    window.location.href = './game.html';
    return;
  }
  requestExpandedMode(e.nativeEvent, 'game');
};

const Splash = ({ api, init }: { api: UnwindApi; init: InitResponse }) => {
  const theme = THEMES[preferredTheme()];
  const game = useMemo(() => new KnotGame(init.knot), [init.knot]);
  const room = useMemo(() => roomFor(init.knot), [init.knot]);
  useEffect(() => {
    applyTheme(theme, init.knot.mood);
    applyRoom(room);
  }, [theme, init.knot.mood, room]);
  const done = init.attempt?.solved && init.attempt.mode === 'ranked';
  const noTimer = () => ({ timerFrac: null, timerUrgent: false, beatPhase: 0 });
  return (
    <>
      <div className="table" />
        <div className="grain" />
      <main className="splash">
        <div className="splash-hoop" style={{ width: 'min(46vmin, 300px)', height: 'min(46vmin, 300px)', display: 'grid' }}>
          <Board game={game} theme={theme} room={room} interactive={false} drawState={noTimer} label="Today's tangled knot" />
        </div>
        <div className="splash-info">
          <h1 className="splash-brand">
            <Lockup size={40} color="var(--logo, var(--accent))" />
          </h1>
          <p className="splash-line">Every knot hides a little wonder.</p>
          <p className="splash-meta">
            Knot No. {init.knot.number} <span aria-hidden="true">/</span> {formatDate(init.knot.date)}
          </p>
          <button className="btn is-primary" onClick={(e) => openGame(e, api)}>
            {done ? 'See your result' : 'Play'}
          </button>
        </div>
      </main>
    </>
  );
};

const App = () => {
  const [conn, setConn] = useState<{ api: UnwindApi; init: InitResponse } | null>(null);
  useEffect(() => {
    applyTheme(THEMES[preferredTheme()], 'dawn');
    void connectApi().then(setConn);
  }, []);
  if (!conn) {
    return (
      <>
        <div className="table" />
        <div className="grain" />
        <div className="loading" role="status">
          <SpoolIcon size={40} />
        </div>
      </>
    );
  }
  return <Splash api={conn.api} init={conn.init} />;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
