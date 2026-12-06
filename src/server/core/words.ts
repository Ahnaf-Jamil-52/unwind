// Guess matching (plan.md 4.7) and a light profanity filter for anything shown to other players.

export const normalise = (s: string): string =>
  s
    .toLowerCase()
    .trim()
    .replace(/^(a|an|the)\s+/, '')
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(?<=[a-z]{3})s$/, '');

/** Damerau-Levenshtein (optimal string alignment) distance. */
export const editDistance = (a: string, b: string): number => {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => {
    const row = new Array<number>(b.length + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
};

export type GuessVerdict = 'correct' | 'close' | 'wrong';

/** Exact alias match, or one typo for words of 5+ letters. Near miss: a known close word, or two typos. */
export const judgeGuess = (
  text: string,
  aliases: readonly string[],
  close: readonly string[]
): GuessVerdict => {
  const g = normalise(text);
  if (!g) return 'wrong';
  const names = aliases.map(normalise).filter(Boolean);
  if (names.some((n) => n === g || (n.length >= 5 && editDistance(n, g) <= 1)))
    return 'correct';
  if (close.map(normalise).includes(g)) return 'close';
  if (names.some((n) => n.length >= 5 && editDistance(n, g) === 2))
    return 'close';
  return 'wrong';
};

// Roots blocked anywhere in the text, and short words blocked only as whole words (so grape,
// peacock, cucumber and canal stay allowed).
const BLOCKED_ANYWHERE = [
  'fuck',
  'shit',
  'cunt',
  'bitch',
  'pussy',
  'penis',
  'vagina',
  'whore',
  'slut',
  'nigg',
  'faggot',
  'retard',
  'hitler',
  'porn',
  'dildo',
  'wank',
  'bastard',
  'asshole',
  'tranny',
  'killyourself',
];
const BLOCKED_WORDS = [
  'dick',
  'boob',
  'boobs',
  'tits',
  'fag',
  'rape',
  'nazi',
  'sex',
  'cum',
  'anal',
  'kike',
  'chink',
  'spic',
  'twat',
  'nude',
  'naked',
  'kys',
  'cock',
];

export const isClean = (s: string): boolean => {
  const t = s.toLowerCase().replace(/[^a-z ]/g, ' ');
  const squashed = t.replace(/ /g, '');
  if (BLOCKED_ANYWHERE.some((w) => squashed.includes(w))) return false;
  const words = t.split(/\s+/).filter(Boolean);
  return !words.some((w) => BLOCKED_WORDS.includes(w));
};

/** Only short, plain, clean guesses are kept for the wall. */
export const wallWorthy = (g: string): boolean =>
  g.length >= 2 && g.length <= 24 && isClean(g);
