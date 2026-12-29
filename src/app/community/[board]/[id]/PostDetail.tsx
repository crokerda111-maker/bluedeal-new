import { notFound } from "next/navigation";
import BoardPostDetail from "../../../../components/BoardPostDetail";
import { getCommunityBoard } from "../../../../lib/boardConfig";
import type { Post } from "../../../../lib/postTypes";

export default function CommunityPost({ boardSlug, postId, initialPost }: { boardSlug: string; postId: string; initialPost: Post | null }) {
  const board = getCommunityBoard(boardSlug);
  if (!board || board.key === "inquiry") notFound();
  return <BoardPostDetail boardKey={board.key} postId={postId} initialPost={initialPost} />;
}
