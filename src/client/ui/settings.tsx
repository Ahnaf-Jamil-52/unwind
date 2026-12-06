// Settings: three switches and a way back into the tutorial. Saved on this device.

import { useState } from 'react';
import { getPrefs, setPrefs, type Prefs } from '../prefs';
import { prefersReducedMotion } from '../theme/tokens';
import { CloseIcon } from './icons';
import { Toggle } from './panels';

type SettingsSheetProps = {
  onClose: () => void;
  onChange: (p: Prefs) => void;
  /** Absent while the tutorial itself is running. */
  onTutorial?: (() => void) | undefined;
};

export const SettingsSheet = ({ onClose, onChange, onTutorial }: SettingsSheetProps) => {
  const [prefs, setLocal] = useState(getPrefs);
  const [motion, setMotion] = useState(prefersReducedMotion);
  const update = (patch: Partial<Prefs>) => {
    const next = setPrefs(patch);
    setLocal(next);
    onChange(next);
  };
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="surface sheet" role="dialog" aria-labelledby="settings-title">
        <button className="icon-btn sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 id="settings-title">Settings</h2>
        <div className="settings-list">
          <Toggle on={prefs.music} label="Music" onChange={(v) => update({ music: v })} />
          <Toggle
            on={motion}
            label="Reduce motion"
            onChange={(v) => {
              setMotion(v);
              update({ reduceMotion: v });
            }}
          />
          <Toggle on={prefs.highContrast} label="High contrast" onChange={(v) => update({ highContrast: v })} />
        </div>
        {onTutorial && (
          <button className="btn is-secondary is-wide" onClick={onTutorial}>
            Replay how to play
          </button>
        )}
      </div>
    </>
  );
};
