import ITNewsClient from "./ITNewsClient";
import { loadPublicBoard } from "../../lib/publicBoard";

export const dynamic = "force-dynamic";
export default async function ITNewsPage() {
  const initial = await loadPublicBoard("it");
  return <ITNewsClient initialPosts={initial.posts} initialFailure={initial.failed} />;
}
