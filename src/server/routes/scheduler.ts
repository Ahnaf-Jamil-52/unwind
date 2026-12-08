// Scheduled jobs (devvit.json "scheduler"). All times UTC.

import { Hono } from 'hono';
import { notifications, reddit, redis } from '@devvit/web/server';
import { ensureDay, K } from '../core/knots';
import { ensureDailyPost } from '../core/post';
import { U } from '../core/users';
import { todayUtc } from '../core/util';

export const scheduler = new Hono();

const ok = (
  c: { json: (v: unknown, s?: 200) => Response },
  extra: Record<string, unknown> = {}
) => c.json({ status: 'ok', ...extra }, 200);

/** 00:00 UTC: today's knot and its pinned post. */
scheduler.post('/daily-post', async (c) => {
  const r = await ensureDailyPost(todayUtc());
  return ok(c, r);
});

/** 00:05 UTC: a safety net in case the midnight job failed, so the day never goes without a post. */
scheduler.post('/finalize-day', async (c) => {
  const r = await ensureDailyPost(todayUtc());
  return ok(c, r);
});

/** Every 10 minutes: community knots ranked by their post score (the Top tab and Sunday picks). */
scheduler.post('/refresh-stats', async (c) => {
  const rows = await redis.zRange(K.communityNew, 0, 99, {
    by: 'rank',
    reverse: true,
  });
  let updated = 0;
  for (const { member } of rows) {
    const postId = await redis.get(`knotpost:${member}`);
    if (!postId) continue;
    try {
      const post = await reddit.getPostById(postId as `t3_${string}`);
      await redis.zAdd(K.communityTop, {
        member,
        score: Math.max(0, post.score),
      });
      updated++;
    } catch (err) {
      console.error('refresh-stats: post lookup failed', member, err);
    }
  }
  return ok(c, { updated });
});

/** 15:00 UTC: one push to players who opted in and have not solved today's knot yet. */
scheduler.post('/daily-reminder', async (c) => {
  const date = todayUtc();
  const sentKey = `reminder:sent:${date}`;
  if (await redis.get(sentKey)) return ok(c, { skipped: true });
  const knot = await ensureDay(date);
  const { postId } = await ensureDailyPost(date);
  let batch: string[] = [];
  let sent = 0;
  const flush = async () => {
    if (batch.length === 0) return;
    const r = await notifications.enqueue({
      title: 'Unwind',
      body: `Knot No. ${knot.number} is ready`,
      recipients: batch.map((userId) => ({
        userId: userId as `t2_${string}`,
        link: postId as `t3_${string}`,
        data: {},
      })),
    });
    sent += r.successCount;
    batch = [];
  };
  for await (const userId of notifications.listOptedInUsersIterator()) {
    if (await redis.hGet(U.solvedIds(date), userId)) continue;
    batch.push(userId);
    if (batch.length >= 1000) await flush();
  }
  await flush();
  await redis.set(sentKey, '1', {
    expiration: new Date(Date.now() + 2 * 86_400_000),
  });
  return ok(c, { sent });
});
