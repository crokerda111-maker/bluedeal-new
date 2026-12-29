import { notFound } from "next/navigation";
import CommunityBoardClient from "./CommunityBoardClient";
import HotdealBoard from "../../../components/HotdealBoard";
import IssueFeed from "../../../components/IssueFeed";
import { getCommunityBoard } from "../../../lib/boardConfig";
import { loadPublicBoard } from "../../../lib/publicBoard";

export const dynamic = "force-dynamic";

type BoardPageProps = {
  params: Promise<{ board: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CommunityBoardPage({ params, searchParams }: BoardPageProps) {
  const { board: slug } = await params;
  const board = getCommunityBoard(slug);
  if (!board) notFound();
  const [initial, search] = await Promise.all([loadPublicBoard(board.key), searchParams]);
  const query = typeof search.q === "string" ? search.q.trim().slice(0, 100) : "";
  const filter = board.key === "hotdeal" ? search.tab : search.type;
  const tab = typeof filter === "string" ? filter.slice(0, 32) : "";
  const props = { initialPosts: initial.posts, initialFailure: initial.failed, initialQuery: query };
  const key = JSON.stringify([slug, query, tab]);

  if (board.key === "hotdeal") {
    return <HotdealBoard key={key} {...props} initialTab={tab} initialNextCursor={initial.nextCursor} initialNow={initial.now} />;
  }
  if (board.key === "issue") {
    return <IssueFeed key={key} {...props} title={board.title} description={board.description} />;
  }
  return <CommunityBoardClient key={key} {...props} boardSlug={slug} initialType={tab} />;
}
