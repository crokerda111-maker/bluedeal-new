import { getPublicPostDetail } from "../../../lib/postPage";
import ITPost from "./PostDetail";
import PostStructuredData from "../../../components/PostStructuredData";

export default async function ITPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await getPublicPostDetail(id, "it");
  return <><PostStructuredData post={post} path={`/it/${id}`} /><ITPost key={id} postId={id} initialPost={post} /></>;
}
