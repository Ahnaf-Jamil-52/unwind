import './fonts';
import './styles/unwind.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getShareData } from '@devvit/web/client';
import type { ChallengeData, InitResponse, LibraryKnot } from '../shared/api';
import { GameScreen } from './GameScreen';
import { connectApi, type UnwindApi } from './net/api';
import { audio } from './audio/engine';
import { applyTheme, preferredTheme, prefersReducedMotion, THEMES } from './theme/tokens';
import { IntroScene } from './ui/IntroScene';
import { createMockApi } from './net/mock';
import { applyPrefClasses, getPrefs } from './prefs';
import { BRAND_KNOT_PALETTE, TUTORIAL_HOUSE, type SeedKnot } from './content/knots';
import { KnotMaker } from './ui/KnotMaker';
import { ModTools } from './ui/ModTools';
import type { BuiltKnot, KnotDraft } from '../shared/maker';
import { LibrarySheet, markPlayed, readPlayed } from './ui/library';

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
  // Knot maker: the studio stays mounted (hidden) while its test round plays, so the drawing survives.
  const [makerOpen, setMakerOpen] = useState(false);
  const [makerTest, setMakerTest] = useState<{ api: UnwindApi; init: InitResponse } | null>(null);
  const [makerSolved, setMakerSolved] = useState<number | null>(null);
  const [modOpen, setModOpen] = useState(false);
  /** Who started the current test round, so the result goes back to the right place. */
  const [testFrom, setTestFrom] = useState<'maker' | 'mod'>('maker');
  const [failed, setFailed] = useState(false);
  const [intro, setIntro] = useState(true);
  // Knot library (moderators and judges): practice rounds on any drawing, played locally and unranked.
  // Preview shortcut: ?library=open starts with the library open (it only shows once connected).
  const [libraryOpen, setLibraryOpen] = useState(() => new URLSearchParams(location.search).get('library') === 'open');
  const [played, setPlayed] = useState(readPlayed);
  const [practice, setPractice] = useState<{ api: UnwindApi; init: InitResponse; knot: LibraryKnot; list: LibraryKnot[] } | null>(null);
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

  const openMaker = () => {
    setMakerSolved(null);
    setMakerOpen(true);
  };
  /** Play the maker's drawing locally, exactly like a real knot. */
  const testKnot = async (b: BuiltKnot, from: 'maker' | 'mod' = 'maker') => {
    setTestFrom(from);
    const seed: SeedKnot = {
      id: `k_draft_${Date.now()}`,
      number: 0,
      mood: b.mood,
      creator: conn?.init.user.username ?? 'you',
      answer: b.answer,
      aliases: [b.answer, ...b.aliases],
      close: b.close,
      home: b.home,
      edges: b.allEdges,
      edgeKinds: b.edgeKinds,
      anchors: b.anchors,
      regions: b.regions,
      dots: [],
      motion: b.motion,
      facing: b.facing,
      palette: BRAND_KNOT_PALETTE,
      bpm: 74,
      songSeconds: 90,
      seed: Math.floor(Math.random() * 9000) + 100,
    };
    const api = createMockApi(undefined, seed);
    const init = await api.init();
    audio.startMusic(init.knot.mood, init.knot.bpm);
    setMakerTest({ api, init });
  };
  const leaveMakerTest = (moves: number | null) => {
    if (moves !== null && testFrom === 'maker') setMakerSolved(moves);
    setMakerTest(null);
    if (conn) audio.startMusic(conn.init.knot.mood, conn.init.knot.bpm);
  };
  const submitKnot = async (draft: KnotDraft, moves: number) => {
    if (!conn) return null;
    try {
      return await conn.api.submitKnot({ draft, selfSolveMoves: moves });
    } catch {
      return null;
    }
  };

  const playLibrary = async (k: LibraryKnot, list: LibraryKnot[]) => {
    setLibraryOpen(false);
    const api = createMockApi(undefined, { ...k, id: `lib_${k.id}` });
    const init = await api.init();
    audio.startMusic(init.knot.mood, init.knot.bpm);
    setPractice({ api, init, knot: k, list });
  };
  /** The next drawing: the first one after this that has not been played yet, else simply the next. */
  const nextLibrary = () => {
    if (!practice) return;
    const { list, knot } = practice;
    const at = list.findIndex((k) => k.id === knot.id);
    const after = [...list.slice(at + 1), ...list.slice(0, at)];
    const pick = after.find((k) => !played[k.id] && k.id !== knot.id) ?? after[0];
    if (pick) void playLibrary(pick, list);
  };
  const leavePractice = () => {
    setPractice(null);
    setLibraryOpen(true);
    if (conn) audio.startMusic(conn.init.knot.mood, conn.init.knot.bpm);
  };
  const redeemJudge = async (code: string) => {
    if (!conn) return { ok: false, message: 'Still loading. Try again.' };
    const res = await conn.api.redeemJudge(code);
    if (res.ok) setConn((c) => (c ? { ...c, init: { ...c.init, user: { ...c.init.user, library: true } } } : c));
    return res;
  };
  // Preview shortcut: ?lib=<number> starts that library drawing.
  useEffect(() => {
    if (!conn?.api.isMock) return;
    const q = new URLSearchParams(location.search);
    const n = Number(q.get('lib'));
    if (n > 0)
      void conn.api.library().then(({ knots }) => {
        const k = knots.find((x) => x.number === n);
        if (k) void playLibrary(k, knots);
      });
    // Runs once when the connection is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn?.api]);

  const openCommunity = async (knotId: string): Promise<boolean> => {
    if (!conn) return false;
    try {
      const next = await conn.api.openCommunity(knotId);
      audio.startMusic(next.init.knot.mood, next.init.knot.bpm);
      setConn(next);
      return true;
    } catch {
      return false;
    }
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
      {conn && practice && !makerTest ? (
        <GameScreen
          key={`${practice.init.knot.id}-${practice.knot.number}`}
          api={practice.api}
          init={practice.init}
          challenge={null}
          onOpenDay={openDay}
          practice={{
            number: practice.knot.number,
            shelf: practice.knot.shelf,
            onExit: leavePractice,
            onNext: nextLibrary,
            onSolved: (r) => {
              markPlayed(practice.knot.id, r);
              setPlayed(readPlayed());
            },
          }}
        />
      ) : conn && makerTest ? (
        <GameScreen
          key={makerTest.init.knot.id}
          api={makerTest.api}
          init={makerTest.init}
          challenge={null}
          onOpenDay={openDay}
          makerTest={{ onDone: (m) => leaveMakerTest(m), onExit: () => leaveMakerTest(null), forMod: testFrom === 'mod' }}
        />
      ) : conn && tut ? (
        <GameScreen key="tutorial" api={tut.api} init={tut.init} challenge={null} onOpenDay={openDay} tutorial={{ home: TUTORIAL_HOUSE.home, onDone: finishTutorial }} />
      ) : conn ? (
        <GameScreen
          key={conn.init.knot.id}
          api={conn.api}
          init={conn.init}
          challenge={conn.init.isToday ? readChallenge(conn.api.isMock, conn.init.knot.id) : null}
          onOpenDay={openDay}
          onTutorial={() => void startTutorial()}
          onMake={openMaker}
          onModerate={() => setModOpen(true)}
          onOpenCommunity={openCommunity}
          onLibrary={() => setLibraryOpen(true)}
          onJudgeCode={redeemJudge}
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
      {makerOpen && (
        <KnotMaker
          hidden={!!makerTest}
          solvedMoves={makerSolved}
          onClose={() => setMakerOpen(false)}
          onTest={(b) => void testKnot(b)}
          onSubmit={submitKnot}
          onPolish={async (req) => {
            try {
              return conn ? await conn.api.refineKnot(req) : null;
            } catch {
              return null;
            }
          }}
        />
      )}
      {libraryOpen && conn && (
        <LibrarySheet api={conn.api} played={played} onPlay={(k, list) => void playLibrary(k, list)} onClose={() => setLibraryOpen(false)} />
      )}
      {modOpen && conn && (
        <ModTools api={conn.api} hidden={!!makerTest} onClose={() => setModOpen(false)} onTest={(b) => void testKnot(b, 'mod')} />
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
