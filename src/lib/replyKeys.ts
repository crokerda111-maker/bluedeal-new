import "server-only";

export const replyCountKey = (postId: string) => "bd:replies:count:" + postId;

// Keep all of a thread's data addressable in the same transaction as its post.
export const replyKeys = (postId: string) => [
  "bd:replies:index:" + postId, "bd:replies:items:" + postId, replyCountKey(postId),
];
