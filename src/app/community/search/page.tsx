import HomeFeed from "../../_components/HomeFeed";
import { homeView } from "../../../lib/homeFeed";
import { pageMetadata } from "../../../lib/site";

export const metadata = pageMetadata("게시글 검색 | 블루딜", "최근 공개 게시글 검색", undefined, true);
export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  if (!query || query.length > 100) return <h1 className="bd-surface p-5">상단 검색창에 검색어를 100자 이내로 입력해 주세요.</h1>;
  return <HomeFeed key={query} query={query} {...await homeView(query)} mode="search"/>;
}
