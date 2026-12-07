// In-memory stand-in for `@devvit/web/server`, so the real server routes can be exercised by
// `npm run test:unit` outside Reddit. tests/ts-resolve.mjs maps the import here. Only what the
// server uses is implemented. `fake` exposes the recorded side effects (comments, posts, pushes).

type Z = Map<string, number>;

const strings = new Map<string, string>();
const hashes = new Map<string, Map<string, string>>();
const zsets = new Map<string, Z>();
const expiries = new Map<string, number>();

const alive = (key: string): boolean => {
  const at = expiries.get(key);
  if (at !== undefined && at <= Date.now()) {
    strings.delete(key);
    hashes.delete(key);
    zsets.delete(key);
    expiries.delete(key);
    return false;
  }
  return true;
};
const hash = (key: string): Map<string, string> => {
  alive(key);
  let h = hashes.get(key);
  if (!h) {
    h = new Map();
    hashes.set(key, h);
  }
  return h;
};
const zset = (key: string): Z => {
  alive(key);
  let z = zsets.get(key);
  if (!z) {
    z = new Map();
    zsets.set(key, z);
  }
  return z;
};
const sorted = (z: Z) => [...z.entries()].map(([member, score]) => ({ member, score })).sort((a, b) => a.score - b.score || a.member.localeCompare(b.member));

export const redis = {
  get: async (key: string): Promise<string | undefined> => (alive(key) ? strings.get(key) : undefined),
  set: async (key: string, value: string, opts?: { expiration?: Date; nx?: boolean }): Promise<string> => {
    if (opts?.nx && alive(key) && strings.has(key)) return '';
    strings.set(key, value);
    if (opts?.expiration) expiries.set(key, opts.expiration.getTime());
    else expiries.delete(key);
    return 'OK';
  },
  del: async (...keys: string[]): Promise<void> => {
    keys.forEach((k) => {
      strings.delete(k);
      hashes.delete(k);
      zsets.delete(k);
      expiries.delete(k);
    });
  },
  incrBy: async (key: string, by: number): Promise<number> => {
    const n = Number((alive(key) && strings.get(key)) || '0') + by;
    strings.set(key, String(n));
    return n;
  },
  expire: async (key: string, seconds: number): Promise<void> => {
    expiries.set(key, Date.now() + seconds * 1000);
  },
  hSet: async (key: string, fields: Record<string, string>): Promise<number> => {
    const h = hash(key);
    let added = 0;
    Object.entries(fields).forEach(([f, v]) => {
      if (!h.has(f)) added++;
      h.set(f, v);
    });
    return added;
  },
  hSetNX: async (key: string, field: string, value: string): Promise<number> => {
    const h = hash(key);
    if (h.has(field)) return 0;
    h.set(field, value);
    return 1;
  },
  hGet: async (key: string, field: string): Promise<string | undefined> => hash(key).get(field),
  hGetAll: async (key: string): Promise<Record<string, string>> => Object.fromEntries(hash(key)),
  hKeys: async (key: string): Promise<string[]> => [...hash(key).keys()],
  hDel: async (key: string, fields: string[]): Promise<number> => fields.filter((f) => hash(key).delete(f)).length,
  hIncrBy: async (key: string, field: string, by: number): Promise<number> => {
    const h = hash(key);
    const n = Number(h.get(field) ?? '0') + by;
    h.set(field, String(n));
    return n;
  },
  zAdd: async (key: string, ...items: { member: string; score: number }[]): Promise<number> => {
    const z = zset(key);
    let added = 0;
    items.forEach(({ member, score }) => {
      if (!z.has(member)) added++;
      z.set(member, score);
    });
    return added;
  },
  zIncrBy: async (key: string, member: string, by: number): Promise<number> => {
    const z = zset(key);
    const n = (z.get(member) ?? 0) + by;
    z.set(member, n);
    return n;
  },
  zScore: async (key: string, member: string): Promise<number | undefined> => zset(key).get(member),
  zCard: async (key: string): Promise<number> => zset(key).size,
  zRank: async (key: string, member: string): Promise<number | undefined> => {
    const i = sorted(zset(key)).findIndex((r) => r.member === member);
    return i < 0 ? undefined : i;
  },
  zRem: async (key: string, members: string[]): Promise<number> => members.filter((m) => zset(key).delete(m)).length,
  zRemRangeByScore: async (key: string, min: number, max: number): Promise<number> => {
    const z = zset(key);
    let n = 0;
    [...z.entries()].forEach(([m, s]) => {
      if (s >= min && s <= max) {
        z.delete(m);
        n++;
      }
    });
    return n;
  },
  zRange: async (key: string, start: number | string, stop: number | string, opts?: { by?: 'rank' | 'score'; reverse?: boolean; limit?: { offset: number; count: number } }) => {
    let rows = sorted(zset(key));
    if (opts?.by === 'score') {
      const lo = Number(start);
      const hi = Number(stop);
      rows = rows.filter((r) => r.score >= Math.min(lo, hi) && r.score <= Math.max(lo, hi));
      if (opts.reverse) rows.reverse();
      if (opts.limit) rows = rows.slice(opts.limit.offset, opts.limit.offset + opts.limit.count);
      return rows;
    }
    if (opts?.reverse) rows.reverse();
    const n = rows.length;
    const a = Number(start) < 0 ? n + Number(start) : Number(start);
    const b = Number(stop) < 0 ? n + Number(stop) : Number(stop);
    return rows.slice(Math.max(0, a), b + 1);
  },
};

export const context: {
  userId: string | undefined;
  username: string | undefined;
  subredditName: string;
  subredditId: string;
  postId: string | undefined;
  loid: string | undefined;
  appName: string;
} = {
  userId: undefined,
  username: undefined,
  subredditName: 'UnwindGame',
  subredditId: 't5_test',
  postId: undefined,
  loid: undefined,
  appName: 'unwindit',
};

type FakePost = { id: string; title: string; score: number; stickied: boolean; postData: unknown; permalink: string };

/** Recorded side effects, for assertions. */
export const fake = {
  posts: [] as FakePost[],
  comments: [] as { id: string; text: string; runAs: string; image?: string }[],
  uploads: [] as string[],
  messages: [] as { to: string; subject: string; text: string }[],
  flairs: [] as { username: string; text: string }[],
  pushes: [] as { title: string; body: string; recipients: number; ids: string[] }[],
  realtime: [] as { channel: string; msg: unknown }[],
  subscribed: [] as string[],
  optedIn: new Set<string>(),
  mods: new Set<string>(['mod_alice']),
  /** Make the next comment as the user fail (as if Reddit refused the user action). */
  refuseUserComment: false,
  /** Comments with pictures fail (the subreddit does not allow images in comments). */
  refuseImageComments: false,
  /** Act as this player for the next requests (undefined = logged out). */
  as(username: string | undefined): void {
    context.username = username;
    context.userId = username ? `t2_${username}` : undefined;
  },
  reset(): void {
    strings.clear();
    hashes.clear();
    zsets.clear();
    expiries.clear();
    fake.posts.length = 0;
    fake.comments.length = 0;
    fake.uploads.length = 0;
    fake.refuseImageComments = false;
    fake.messages.length = 0;
    fake.flairs.length = 0;
    fake.pushes.length = 0;
    fake.realtime.length = 0;
    fake.subscribed.length = 0;
    fake.optedIn.clear();
    fake.refuseUserComment = false;
  },
};

const postObject = (p: FakePost) => ({
  ...p,
  sticky: async () => {
    p.stickied = true;
  },
  unsticky: async () => {
    p.stickied = false;
  },
});

export const reddit = {
  getCurrentUsername: async (): Promise<string | undefined> => context.username,
  submitCustomPost: async (opts: { title: string; postData?: unknown }) => {
    const id = `t3_post${fake.posts.length + 1}`;
    const p: FakePost = { id, title: opts.title, score: 1, stickied: false, postData: opts.postData, permalink: `/r/${context.subredditName}/comments/${id.slice(3)}/` };
    fake.posts.push(p);
    return postObject(p);
  },
  getPostById: async (id: string) => {
    const p = fake.posts.find((x) => x.id === id);
    if (!p) throw new Error(`no post ${id}`);
    return postObject(p);
  },
  submitComment: async (opts: { id: string; text?: string; richtext?: RichTextBuilder; runAs?: string }) => {
    if (opts.runAs === 'USER' && fake.refuseUserComment) throw new Error('user actions not approved');
    const image = opts.richtext?.image_;
    if (image && fake.refuseImageComments) throw new Error('images are not allowed in comments here');
    const text = opts.text ?? opts.richtext?.text_ ?? '';
    fake.comments.push({ id: opts.id, text, runAs: opts.runAs ?? 'APP', ...(image ? { image } : {}) });
    return { id: `t1_c${fake.comments.length}` };
  },
  sendPrivateMessage: async (opts: { to: string; subject: string; text: string }) => {
    fake.messages.push(opts);
  },
  setUserFlair: async (opts: { username: string; text: string }) => {
    fake.flairs.push({ username: opts.username, text: opts.text });
  },
  subscribeToCurrentSubreddit: async () => {
    if (context.username) fake.subscribed.push(context.username);
  },
  getModerators: (opts: { username?: string }) => ({
    all: async () => [...fake.mods].filter((m) => !opts.username || m === opts.username).map((username) => ({ username })),
  }),
  getSnoovatarUrl: async (name: string): Promise<string | undefined> => (name.startsWith('a') ? `https://example.invalid/${name}.png` : undefined),
};

export const realtime = {
  send: async (channel: string, msg: unknown) => {
    fake.realtime.push({ channel, msg });
  },
};

export const notifications = {
  isOptedIn: async (userId: string) => fake.optedIn.has(userId),
  optInCurrentUser: async () => {
    if (context.userId) fake.optedIn.add(context.userId);
    return { success: true };
  },
  optOutCurrentUser: async () => {
    if (context.userId) fake.optedIn.delete(context.userId);
    return { success: true };
  },
  listOptedInUsersIterator: async function* () {
    for (const u of fake.optedIn) yield u;
  },
  enqueue: async (opts: { title: string; body: string; recipients: { userId: string }[] }) => {
    fake.pushes.push({ title: opts.title, body: opts.body, recipients: opts.recipients.length, ids: opts.recipients.map((r) => r.userId) });
    return { successCount: opts.recipients.length, failureCount: 0 };
  },
};

export const media = {
  upload: async (opts: { url: string; type: string }) => {
    if (!opts.url.startsWith('data:image/png;base64,')) throw new Error('not a png data url');
    fake.uploads.push(opts.url);
    const n = fake.uploads.length;
    return { mediaId: `m${n}`, mediaUrl: `https://i.example.invalid/card${n}.png` };
  },
};

/** Just enough rich text for comments: paragraphs of text and one picture. */
export class RichTextBuilder {
  text_ = '';
  image_: string | undefined;
  paragraph(cb: (p: { text: (o: { text: string }) => void }) => void): this {
    cb({ text: (o) => (this.text_ += o.text) });
    return this;
  }
  image(o: { mediaUrl: string }): this {
    this.image_ = o.mediaUrl;
    return this;
  }
}

export const createServer = (): never => {
  throw new Error('not available in tests');
};
export const getServerPort = (): number => 0;
