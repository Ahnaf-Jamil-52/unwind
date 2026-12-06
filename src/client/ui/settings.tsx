// Settings: sound, music and motion switches, and a way back into the tutorial. Saved on this device.

import { useState } from 'react';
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
};

export const SettingsSheet = ({ onClose, onChange, onTutorial, onMake, onModerate }: SettingsSheetProps) => {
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
