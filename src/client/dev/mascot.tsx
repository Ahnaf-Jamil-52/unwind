// Dev-only sheet of every mascot expression. Served by `npm run dev:ui` at /dev/mascot.html; not part of the build.
import '../fonts';
import '../styles/unwind.css';
import { createRoot } from 'react-dom/client';
import { Mascot, type MascotMood } from '../ui/Mascot';

const moods: MascotMood[] = ['idle', 'happy', 'wow', 'think', 'wink', 'sleepy', 'cheer'];

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, padding: 24, alignItems: 'end', ['--accent-card' as string]: '#7B3FA0' }}>
    <Mascot mood="happy" size={260} yarn />
    {moods.map((m) => (
      <div key={m} style={{ textAlign: 'center', font: '700 14px Nunito, sans-serif' }}>
        <Mascot mood={m} size={140} />
        <div>{m}</div>
      </div>
    ))}
    <Mascot mood="idle" size={48} />
  </div>,
);
