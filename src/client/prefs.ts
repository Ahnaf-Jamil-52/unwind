// Player settings kept on this device: music, motion and contrast.

export type Prefs = {
  /** null follows the device setting (prefers-reduced-motion). */
  reduceMotion: boolean | null;
  highContrast: boolean;
  music: boolean;
};

const KEY = 'unwind-prefs';
const DEFAULTS: Prefs = { reduceMotion: null, highContrast: false, music: true };

export const getPrefs = (): Prefs => {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>) };
  } catch {
    return DEFAULTS;
  }
};

/** Classes on <html> let CSS follow the in-game settings as well as the device ones. */
export const applyPrefClasses = (p: Prefs = getPrefs()): void => {
  const root = document.documentElement;
  root.classList.toggle('reduce-motion', p.reduceMotion === true);
  root.classList.toggle('high-contrast', p.highContrast);
};

export const setPrefs = (patch: Partial<Prefs>): Prefs => {
  const next = { ...getPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage may be blocked; the change still applies for this visit
  }
  applyPrefClasses(next);
  return next;
};
