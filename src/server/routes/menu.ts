import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { ensureDailyPost } from '../core/post';

export const menu = new Hono();

/** Moderator recovery action: make sure today's post exists, then open it. */
menu.post('/post-create', async (c) => {
  try {
    const { postId, created } = await ensureDailyPost();
    return c.json<UiResponse>(
      {
        showToast: created
          ? "Today's knot is posted"
          : "Today's knot was already posted",
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${postId.replace(/^t3_/, '')}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      { showToast: "Could not post today's knot" },
      400
    );
  }
});
