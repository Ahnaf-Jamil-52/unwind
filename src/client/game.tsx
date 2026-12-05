import './fonts';
import './styles/unwind.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { GameScreen } from './GameScreen';
import { connectApi, type UnwindApi } from './net/api';
import { audio } from './audio/engine';
import { applyTheme, preferredTheme, prefersReducedMotion, THEMES } from './theme/tokens';
import { IntroScene } from './ui/IntroScene';

const App = () => {
  const [conn, setConn] = useState<{ api: UnwindApi; init: InitResponse } | null>(null);
  const [failed, setFailed] = useState(false);
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    applyTheme(THEMES[preferredTheme()], 'dawn');
    connectApi()
      .then(setConn)
      .catch(() => setFailed(true));
  }, []);
  const begin = () => {
    if (!conn) return;
    const { mood, bpm } = conn.init.knot;
    audio.unlock(mood);
    audio.startMusic(mood, bpm);
    audio.chime();
    setTimeout(() => setIntro(false), 700);
  };
  return (
    <>
      {conn ? (
        <GameScreen api={conn.api} init={conn.init} />
      ) : (
        <>
          <div className="table" />
          {failed && (
            <div className="loading" role="status">
              Could not load today's knot. Pull to refresh.
            </div>
          )}
        </>
      )}
      {intro && <IntroScene ready={!!conn} onBegin={begin} reducedMotion={prefersReducedMotion()} />}
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
