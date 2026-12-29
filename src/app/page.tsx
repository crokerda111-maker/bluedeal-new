import Link from "next/link";
import HomeFeed from "./_components/HomeFeed";
import Glyph from "./_components/Glyph";
import { homeView } from "../lib/homeFeed";
import { pageMetadata, SITE_DESCRIPTION, SITE_URL } from "../lib/site";
import JsonLd from "../components/JsonLd";
import { GUIDE_POSTS } from "../content/guides";
import { COMMUNITY_BOARDS } from "../lib/boardConfig";

export const metadata = pageMetadata("블루딜 | PC 하드웨어 커뮤니티와 핫딜", SITE_DESCRIPTION, "/");
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const view = await homeView();
  return <div className="space-y-5 pb-4">
    <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: "블루딜", alternateName: "BLUEDEAL", url: SITE_URL, inLanguage: "ko-KR" }} />
    <nav aria-label="게시판 바로가기" className="bd-scroll-row flex items-center gap-2 overflow-x-auto">
      {COMMUNITY_BOARDS.filter(b => b.key !== "hotdeal").map(b =>
        <Link key={b.key} href={"/community/" + b.slug} prefetch={false} className="bd-subtle shrink-0 rounded-lg border border-[#2a374b] bg-[#151d2a] px-4 font-medium hover:border-blue-500">{b.title}</Link>)}
    </nav>
    <HomeFeed {...view}/>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2.15fr)_minmax(325px,1fr)]">
      <section className="bd-surface px-5">
        <div className="flex min-h-14 items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Glyph name="book" className="text-blue-300" size={20}/>하드웨어 가이드</h2>
          <Link href="/guides" prefetch={false} className="bd-subtle text-xs">전체 보기 <Glyph name="next" size={14}/></Link>
        </div>
        {GUIDE_POSTS.slice().reverse().slice(0, 4).map(g => <Link key={g.slug} href={"/guides/" + g.slug} prefetch={false} className="flex min-h-12 items-center gap-3 border-t border-white/[.07] py-2 text-sm text-slate-200 hover:text-blue-300">
          <span className="hidden text-xs font-semibold text-blue-300 sm:block">{g.category}</span>{g.title}
        </Link>)}
      </section>
      <section className="bd-surface px-5">
        <h2 className="flex min-h-14 items-center gap-2 text-lg font-bold"><Glyph name="chip" className="text-blue-300" size={20}/>PC 도구</h2>
        {[[ "/scores", "부품 점수 비교"], ["/prices", "부품별 가격 현황"], ["/evaluate", "직접 조립 비용 계산"], ["/prices/fullpc", "완본체 비교"]].map(([href, label]) =>
          <Link key={href} href={href} prefetch={false} className="bd-subtle flex min-h-12 justify-between border-t border-white/[.07]">{label}<Glyph name="next" size={15}/></Link>)}
      </section>
    </div>
  </div>;
}
