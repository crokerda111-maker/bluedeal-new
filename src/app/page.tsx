import Link from "next/link";
import HomeFeed from "./_components/HomeFeed";
import MarketplaceFullPcPicks from "../components/MarketplaceFullPcPicks";
import MonthlyEvents from "./_components/MonthlyEvents";
import GuideCards from "../components/GuideCards";
import { getPriceView } from "../lib/prices";
import { pageMetadata, SITE_URL } from "../lib/site";
import JsonLd from "../components/JsonLd";

export const metadata = pageMetadata("블루딜 | PC 구성·가격비교와 구매 가이드", "완본체와 PC 부품의 구성·배송 포함 확인가·구매 조건을 비교하세요. 예산별 탐색, 직접 조립 비용 계산과 공식 자료 기반 구매 가이드를 제공합니다.", "/");
export const dynamic = "force-dynamic";

function SectionTitle({ title, description, href, action }: { title: string; description: string; href: string; action: string }) {
  return <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold sm:text-2xl">{title}</h2><p className="mt-2 text-sm leading-6 text-white/75">{description}</p></div><Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-sm text-cyan-200 underline underline-offset-4">{action}</Link></div>;
}

export default async function HomePage() {
  const { data, now } = await getPriceView("fullpc");
  return <div className="space-y-8 pb-6 sm:space-y-12">
    <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: "블루딜", alternateName: "BLUEDEAL", url: SITE_URL, inLanguage: "ko-KR" }} />
    <section className="bd-surface p-5 sm:p-8" aria-labelledby="home-title">
      <p className="text-sm font-medium text-cyan-200">내 예산에 맞는 PC, 근거를 보고 고르세요</p>
      <h1 id="home-title" className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">구성과 총비용을<br className="sm:hidden" /> 함께 비교하세요</h1>
      <p className="mt-4 max-w-2xl text-base leading-7 text-white/80">완본체부터 부품까지, 사양과 판매 조건을 확인하고 구매 전 놓치기 쉬운 차이를 살펴봅니다.</p>
      <form action="/prices#registered-products" method="get" role="search" className="mt-5 flex gap-2">
        <label htmlFor="home-search" className="sr-only">모델·특징·판매자 검색</label>
        <input id="home-search" name="q" type="search" maxLength={100} placeholder="예: 9800X3D, RTX 5070, SSD" className="min-h-12 min-w-0 flex-1 rounded-xl border border-white/25 bg-slate-950/60 px-3 text-base placeholder:text-white/55 focus-visible:outline-2 focus-visible:outline-cyan-200" />
        <button className="min-h-12 rounded-xl bg-cyan-200 px-5 font-semibold text-slate-950 hover:bg-cyan-100">검색</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">{[
        ["/prices/fullpc", "완본체 비교"], ["/evaluate", "직접 조립 비용 계산"], ["/guides", "구매 가이드"],
      ].map(([href, title]) => <Link key={href} href={href} prefetch={false} className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-3 hover:bg-white/10">{title}</Link>)}</div>
      <form action="/prices/fullpc#fullpc-picks" method="get" className="mt-5 flex flex-wrap items-end gap-2 border-t border-white/10 pt-4">
        <label className="min-w-0 flex-1 text-sm text-white/80" htmlFor="home-budget">완본체 최대 예산
          <input id="home-budget" name="pcBudget" placeholder="200만원 또는 2,000,000" maxLength={24} className="mt-2 block min-h-11 w-full rounded-xl border border-white/20 bg-slate-950/50 px-3 text-base focus-visible:outline-2 focus-visible:outline-cyan-200" />
        </label><button className="min-h-11 rounded-xl border border-cyan-200/40 bg-cyan-200/10 px-4 text-sm font-semibold text-cyan-100 hover:bg-cyan-200/20">예산으로 찾기</button>
      </form>
    </section>
    <MarketplaceFullPcPicks items={data.items} now={now} home />
    <section className="space-y-4" aria-labelledby="home-guides-title"><h2 id="home-guides-title" className="text-xl font-semibold sm:text-2xl">구매 전에 읽어보세요</h2><GuideCards /></section>
    <MonthlyEvents now={now} />
    <HomeFeed
      hotdealHeading={<SectionTitle title="지금 확인할 핫딜" description="확인된 옵션과 배송·할인 조건을 함께 살펴보세요." href="/community/hotdeal" action="핫딜 전체 보기" />}
      recentHeading={<SectionTitle title="새로운 IT 소식과 이야기" description="하드웨어 소식과 사용자 경험을 확인하세요." href="/community" action="커뮤니티 보기" />} />
    <nav aria-label="주제별 둘러보기" className="flex flex-wrap gap-2 text-sm">{[
      ["/prices/cpu", "CPU"], ["/prices/gpu", "그래픽카드"], ["/prices/ssd", "SSD"], ["/prices/motherboard", "메인보드"], ["/prices/ram", "RAM"],
      ["/community/hardware", "하드웨어 질문"], ["/community/review", "사용기"], ["/community/resources", "자료실"],
    ].map(([href, title]) => <Link key={href} href={href} prefetch={false} className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-4 text-white/80 hover:bg-white/10">{title}</Link>)}</nav>
  </div>;
}
