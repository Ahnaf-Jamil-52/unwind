import type { ScoreBreakdown } from '../../shared/api';

export const pct = (p: number): string => `${Math.round(p * 100)}%`;

/** Who made a knot: a real maker as u/name, or Unwind for the team's own drawings. */
export const byName = (creator: string): string => (creator === 'unwind' ? 'Unwind' : `u/${creator}`);

export const withArticle = (word: string): string => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);

export const formatDate = (iso: string): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
};

/** Spoiler-free result line for the share comment (plan.md section 4.15). */
export const shareLine = (number: number, score: ScoreBreakdown): string =>
  [
    `Unwind #${number}`,
    score.calledAtP !== null ? `called it at ${pct(score.calledAtP)}` : 'unwound it',
    score.golf,
    score.perfectCadence ? 'perfect cadence' : null,
    `${score.total} pts`,
  ]
    .filter(Boolean)
    .join(' | ');
