import "server-only";
import { listHotdealPage, listOnlinePostsByBoard } from "./onlinePosts";
import { publicPost } from "./postAccess";
import type { BoardKey, Post } from "./postTypes";

export async function loadPublicBoard(boardKey: BoardKey): Promise<{ posts: Post[]; nextCursor: string | null; failed: boolean; now: number }> {
  const now = Date.now();
  if (boardKey === "inquiry") return { posts: [], nextCursor: null, failed: false, now };
  try {
    const page = boardKey === "hotdeal" ? await listHotdealPage(null) : { posts: await listOnlinePostsByBoard(boardKey, 50, { includeHotdealClicks: false }), nextCursor: null };
    if (!page) throw new Error("Public board is unavailable.");
    return { ...page, posts: page.posts.filter(post => post.boardKey === boardKey && !post.isPrivate).map(publicPost), failed: false, now };
  } catch { return { posts: [], nextCursor: null, failed: true, now }; }
}
