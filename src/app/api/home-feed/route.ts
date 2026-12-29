import { loadHomeFeed } from "../../../lib/homeFeed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
  const queries = new URL(request.url).searchParams.getAll("q");
  if (queries.length > 1 || (queries[0]?.length ?? 0) > 100) {
    return Response.json({ error: "검색어 하나를 100자 이내로 입력해 주세요." }, { headers, status: 400 });
  }
  return Response.json(await loadHomeFeed(queries[0]), { headers });
}
