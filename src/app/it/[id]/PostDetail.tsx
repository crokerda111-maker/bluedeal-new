import BoardPostDetail from "../../../components/BoardPostDetail";
import type { Post } from "../../../lib/postTypes";

export default function ITPost({ postId, initialPost }: { postId: string; initialPost: Post | null }) {
  return <BoardPostDetail boardKey="it" postId={postId} initialPost={initialPost} />;
}
