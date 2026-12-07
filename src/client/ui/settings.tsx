// Settings: sound, music and motion switches, and a way back into the tutorial. Saved on this device.
// Judges can unlock the knot library here with the pass code from the hackathon submission.

import { useState, type FormEvent } from 'react';
import { getPrefs, setPrefs, type Prefs } from '../prefs';
import { prefersReducedMotion } from '../theme/tokens';
import { CloseIcon } from './icons';
import { Toggle } from './panels';
import { audio } from '../audio/engine';

type SettingsSheetProps = {
  onClose: () => void;
  onChange: (p: Prefs) => void;
  /** Absent while the tutorial itself is running. */
  onTutorial?: (() => void) | undefined;
  /** Approved makers only. */
  onMake?: (() => void) | undefined;
  /** Moderators only. */
  onModerate?: (() => void) | undefined;
  /** Moderators and judges: open the knot library. */
  onLibrary?: (() => void) | undefined;
  /** Signed-in players without library access: enter the judges' pass code. */
  onJudgeCode?: ((code: string) => Promise<{ ok: boolean; message: string }>) | undefined;
};

/** The judges' pass: one short field, a clear answer. */
const JudgePass = ({ onSubmit }: { onSubmit: (code: string) => Promise<{ ok: boolean; message: string }> }) => {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    try {
      setNote(await onSubmit(code.trim()));
    } catch {
      setNote({ ok: false, message: 'Could not check the code. Try again.' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="judge-pass" onSubmit={(e) => void send(e)}>
      <label htmlFor="judge-code">Judging the hackathon? Enter your pass code to play every drawing.</label>
      <div className="sheet-row">
        <input
          id="judge-code"
          className="guess-input"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Pass code"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={32}
        />
        <button className="btn is-secondary" type="submit" disabled={busy || !code.trim()}>
          Unlock
        </button>
      </div>
      {note && (
        <p className={`judge-note ${note.ok ? 'is-good' : 'is-bad'}`} role="status">
          {note.message}
        </p>
      )}
    </form>
  );
};

export const SettingsSheet = ({ onClose, onChange, onTutorial, onMake, onModerate, onLibrary, onJudgeCode }: SettingsSheetProps) => {
  const [prefs, setLocal] = useState(getPrefs);
  const [motion, setMotion] = useState(prefersReducedMotion);
  const [sound, setSound] = useState(() => !audio.muted);
  const update = (patch: Partial<Prefs>) => {
    const next = setPrefs(patch);
    setLocal(next);
    onChange(next);
  };
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet is-settings" role="dialog" aria-labelledby="settings-title">
        <button className="icon-btn sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 id="settings-title">Settings</h2>
        <div className="settings-list">
          <Toggle
            on={sound}
            label="Sound"
            onChange={(v) => {
              audio.setMuted(!v);
              setSound(v);
              if (v) audio.tap(0.2);
            }}
          />
          <Toggle on={prefs.music} label="Music" onChange={(v) => update({ music: v })} />
          <Toggle
            on={motion}
            label="Reduce motion"
            onChange={(v) => {
              setMotion(v);
              update({ reduceMotion: v });
            }}
          />
        </div>
        {onLibrary && (
          <button className="btn is-primary is-wide settings-make" onClick={onLibrary}>
            Knot library
          </button>
        )}
        {onJudgeCode && <JudgePass onSubmit={onJudgeCode} />}
        {onMake && (
          <button className="btn is-primary is-wide settings-make" onClick={onMake}>
            Make a knot
          </button>
        )}
        {onModerate && (
          <button className="btn is-secondary is-wide settings-make" onClick={onModerate}>
            Moderator tools
          </button>
        )}
        {onTutorial && (
          <button className="btn is-secondary is-wide" onClick={onTutorial}>
            Replay how to play
          </button>
        )}
      </div>
    </>
  );
};
