// Creating posts: the daily knot (scheduler or mod menu) and approved community knots.

import { context, media, reddit, redis } from '@devvit/web/server';
import { ensureDay, K, type StoredKnot } from './knots';
import { tangleDataUrl } from './shareImage';
import { addDays, todayUtc } from './util';

/** Upload the spoiler-free tangle picture; the post still works without it. */
const shareImage = async (knot: StoredKnot): Promise<string | undefined> => {
  try {
    const asset = await media.upload({
      url: tangleDataUrl(knot.scrambled, knot.edges),
      type: 'image',
    });
    return asset.mediaUrl;
  } catch (err) {
    console.error('share image upload failed', err);
    return undefined;
  }
};

const submit = async (knot: StoredKnot, title: string, fallback: string) => {
  const image = await shareImage(knot);
  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title,
    entry: 'default',
    postData: { knotId: knot.id },
    textFallback: { text: fallback },
    ...(image ? { styles: { shareImageUrl: image } } : {}),
  });
  await redis.set(K.post(post.id), knot.id);
  return post;
};

/** Today's post, created once per day: pinned, and yesterday's post unpinned. */
export const ensureDailyPost = async (
  date: string = todayUtc()
): Promise<{ postId: string; created: boolean }> => {
  const existing = await redis.get(K.dailyPost(date));
  if (existing) return { postId: existing, created: false };
  // Same atomic lock idea as ensureDay: only one caller creates the post.
  const lock = `dailypostlock:${date}`;
  if ((await redis.incrBy(lock, 1)) !== 1) {
    await new Promise((r) => setTimeout(r, 1500));
    const again = await redis.get(K.dailyPost(date));
    if (again) return { postId: again, created: false };
    throw new Error('daily post is being created');
  }
  await redis.expire(lock, 60);
  try {
    const knot = await ensureDay(date);
    const post = await submit(
      knot,
      `Knot No. ${knot.number}: untangle the threads, name the picture`,
      `Unwind, Knot No. ${knot.number}. Open this post in the Reddit app or on reddit.com to play.`
    );
    await redis.set(K.dailyPost(date), post.id);
    try {
      const yesterday = await redis.get(K.dailyPost(addDays(date, -1)));
      if (yesterday)
        await (
          await reddit.getPostById(yesterday as `t3_${string}`)
        ).unsticky();
      await post.sticky(1);
    } catch (err) {
      console.error('pinning the daily post failed', err);
    }
    return { postId: post.id, created: true };
  } finally {
    await redis.del(lock);
  }
};

export const createCommunityPost = async (knot: StoredKnot) =>
  submit(
    knot,
    // Names without u/: the post never pings anyone (the maker gets a private message instead).
    `Community knot by ${knot.creator}: can you name it?`,
    `A community knot drawn by ${knot.creator}. Open this post on Reddit to play.`
  );
