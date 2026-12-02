import { notFound } from "next/navigation";
import CommunityBoardClient from "./CommunityBoardClient";
import HotdealBoard from "../../../components/HotdealBoard";
import IssueFeed from "../../../components/IssueFeed";
import { getCommunityBoard } from "../../../lib/boardConfig";
import { loadPublicBoard } from "../../../lib/publicBoard";

export const dynamic = "force-dynamic";
export default async function CommunityBoardPage({ params }: { params: Promise<{ board: string }> }) {
  const { board: slug } = await params;
  const board = getCommunityBoard(slug);
  if (!board) notFound();
  const initial = await loadPublicBoard(board.key);
  if (board.key === "hotdeal") return <HotdealBoard initialPosts={initial.posts} initialNextCursor={initial.nextCursor} initialNow={initial.now} initialFailure={initial.failed} />;
  if (board.key === "issue") return <IssueFeed title={board.title} description={board.description} initialPosts={initial.posts} initialFailure={initial.failed} />;
  return <CommunityBoardClient key={slug} boardSlug={slug} initialPosts={initial.posts} initialFailure={initial.failed} />;
}
