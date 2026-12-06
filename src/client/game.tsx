import './fonts';
import './styles/unwind.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getShareData } from '@devvit/web/client';
import type { ChallengeData, InitResponse } from '../shared/api';
import { GameScreen } from './GameScreen';
import { connectApi, type UnwindApi } from './net/api';
import { audio } from './audio/engine';
import { applyTheme, preferredTheme, prefersReducedMotion, THEMES } from './theme/tokens';
import { IntroScene } from './ui/IntroScene';
import { createMockApi } from './net/mock';
import { applyPrefClasses, getPrefs } from './prefs';
import { TUTORIAL_HOUSE } from './content/knots';

const TUTORIAL_KEY = 'unwind-tutorial-done';

/** First launch shows the tutorial; ?tutorial=1 forces it and ?tutorial=0 skips it (for tests). */
const wantsTutorial = (init: InitResponse) => {
  const p = new URLSearchParams(location.search).get('tutorial');
  if (p === '1') return true;
  if (p === '0') return false;
  return !init.user.tutorialDone && localStorage.getItem(TUTORIAL_KEY) !== '1';
};

/** A challenge from a shared link (getShareData on Reddit, ?challenge= in the preview). Untrusted: validated. */
const readChallenge = (isMock: boolean, knotId: string): ChallengeData | null => {
  try {
    let raw: string | undefined;
    if (isMock) {
      const p = new URLSearchParams(location.search).get('challenge');
      raw = p ? atob(p) : undefined;
    } else {
      raw = getShareData() ?? undefined;
    }
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<ChallengeData>;
    if (d.type !== 'challenge' || typeof d.from !== 'string' || typeof d.score !== 'number') return null;
    if (!/^[A-Za-z0-9_-]{2,24}$/.test(d.from) || d.score < 0 || d.score > 1000) return null;
    if (d.knotId !== knotId) return null;
    return { type: 'challenge', from: d.from, score: Math.round(d.score), calledAtP: typeof d.calledAtP === 'number' ? d.calledAtP : null, knotId };
  } catch {
    return null;
  }
};

const App = () => {
  const [conn, setConn] = useState<{ api: UnwindApi; init: InitResponse } | null>(null);
  // The tutorial round runs on a local copy of the house knot, never on the server.
  const [tut, setTut] = useState<{ api: UnwindApi; init: InitResponse } | null>(null);
  const [failed, setFailed] = useState(false);
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    applyPrefClasses();
    audio.setMusicOn(getPrefs().music);
    applyTheme(THEMES[preferredTheme()], 'dawn');
    connectApi()
      .then(async (c) => {
        if (wantsTutorial(c.init)) {
          const api = createMockApi(undefined, TUTORIAL_HOUSE);
          setTut({ api, init: await api.init() });
        }
        setConn(c);
      })
      .catch(() => setFailed(true));
  }, []);
  const begin = () => {
    if (!conn) return;
    const { mood, bpm } = (tut ?? conn).init.knot;
    audio.unlock(mood);
    audio.startMusic(mood, bpm);
    audio.chime();
    setTimeout(() => setIntro(false), 700);
  };
  const finishTutorial = () => {
    localStorage.setItem(TUTORIAL_KEY, '1');
    if (conn) audio.startMusic(conn.init.knot.mood, conn.init.knot.bpm);
    setTut(null);
  };

  const startTutorial = async () => {
    const api = createMockApi(undefined, TUTORIAL_HOUSE);
    const init = await api.init();
    audio.startMusic(init.knot.mood, init.knot.bpm);
    setTut({ api, init });
  };

  /** Replace the knot on screen with another day's; music follows the knot's mood and tempo. */
  const openDay = async (date: string): Promise<boolean> => {
    if (!conn) return false;
    try {
      const next = await conn.api.openDay(date);
      audio.startMusic(next.init.knot.mood, next.init.knot.bpm);
      setConn(next);
      return true;
    } catch {
      return false;
    }
  };
  return (
    <>
      {conn && tut ? (
        <GameScreen key="tutorial" api={tut.api} init={tut.init} challenge={null} onOpenDay={openDay} tutorial={{ home: TUTORIAL_HOUSE.home, onDone: finishTutorial }} />
      ) : conn ? (
        <GameScreen
          key={conn.init.knot.id}
          api={conn.api}
          init={conn.init}
          challenge={conn.init.isToday ? readChallenge(conn.api.isMock, conn.init.knot.id) : null}
          onOpenDay={openDay}
          onTutorial={() => void startTutorial()}
        />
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
