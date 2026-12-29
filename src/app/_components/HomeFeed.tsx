"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import HotdealPhoto from "../../components/HotdealPhoto";
import type { HomeDeal, HomeFeedData, HomePost } from "../../lib/homeFeed";
import Glyph from "./Glyph";
import ScoreLink from "./ScoreLink";

const labels = {
  it: ["IT 소식", "bg-[#193356] text-[#92c7ff]"], free: ["자유", "bg-[#183d3e] text-teal-200"],
  hardware: ["하드웨어", "bg-[#2c3157] text-indigo-200"], review: ["리뷰", "bg-[#3e2b52] text-purple-200"],
  overclock: ["오버클럭", "bg-[#423423] text-amber-200"], resources: ["자료실", "bg-[#253444] text-sky-200"],
  issue: ["이슈", "bg-[#4a2840] text-pink-200"], hotdeal: ["핫딜", "bg-[#4c2a2b] text-orange-200"],
};
const tabs: [string, (p: HomePost) => boolean, string][] = [
  ["모아보기", () => true, "/community/free/write"],
  ["자유", p => p.boardKey === "free", "/community/free/write"],
  ["질문", p => p.type === "question", "/community/hardware/write?type=question"],
  ["리뷰·팁", p => p.boardKey === "review" || p.type === "tip", "/community/review/write"],
  ["IT 소식", p => p.boardKey === "it", "/it"],
];
function dateText(date: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(date)) return "날짜 미확인";
  return date.startsWith(today) ? date.slice(11, 16) : date.slice(date.startsWith(today.slice(0, 4)) ? 5 : 2, 10).replaceAll("-", ".");
}

function PostRow({ post, today }: { post: HomePost; today: string }) {
  const [label, color] = labels[post.boardKey];
  return <li>
    <Link href={post.href} prefetch={false} className="group grid min-h-[49px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-2 hover:bg-blue-400/[.07] sm:grid-cols-[auto_minmax(0,1fr)_5.5rem_4rem] sm:gap-x-3 sm:px-5">
      <span className={"row-span-2 w-[57px] rounded py-1 text-center text-[11px] font-semibold sm:row-span-1 sm:w-[66px] sm:text-xs " + color}>{label}</span>
      <span className="col-span-2 flex min-w-0 items-center gap-1.5 text-[15px] font-medium leading-[1.55] text-[#edf2fb] group-hover:text-blue-300 sm:col-span-1">
        {(post.type === "question" || post.type === "tip") && <span className="shrink-0 text-sm text-blue-300">{post.typeLabel}</span>}
        <span className="line-clamp-2 break-words sm:block sm:truncate">{post.title}</span>
        {!!post.replyCount && <span aria-label={"댓글 " + post.replyCount + "개"} className="shrink-0 text-[13px] font-bold text-[#66b1ff]">[{post.replyCount}]</span>}
      </span>
      <span className="truncate text-xs text-slate-400 sm:text-center sm:text-[13px]">{post.author}</span>
      <time dateTime={post.createdAt} title={post.date + " KST"} className="text-right text-xs tabular-nums text-slate-400">{dateText(post.date, today)}</time>
    </Link>
  </li>;
}

function Deals({ deals, recent, today }: { deals: HomeDeal[] | null; recent: HomeDeal[]; today: string }) {
  const active = !!deals?.length;
  const items = (active ? deals : recent).slice(0, 5);
  return <section className="bd-surface px-4 sm:px-5">
    <div className="flex min-h-14 items-center justify-between border-b border-white/10">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Glyph name="fire" size={21} className="text-[#ff866f]"/>{active || !items.length ? "핫딜" : "지난 핫딜"}</h2>
      <Link href="/community/hotdeal" prefetch={false} className="bd-subtle text-xs">전체 보기 <Glyph name="next" size={14}/></Link>
    </div>
    {items.length ? <ul className="divide-y divide-white/[.07]">{items.map(d => <li key={d.href}>
      <Link href={d.href} prefetch={false} className="group flex min-h-20 items-center gap-3 py-3">
        {d.image && <div className="w-[62px] shrink-0 overflow-hidden rounded-md bg-white [&>div]:aspect-square"><HotdealPhoto src={d.image} alt=""/></div>}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400"><span className="truncate">{d.store}</span>
            <time dateTime={d.checkedAt} className="shrink-0">{dateText(d.date, today)}</time>
          </div>
          <h3 className="my-1 line-clamp-2 text-sm font-medium leading-5 text-slate-100 group-hover:text-blue-300">{d.title}</h3>
          <div className="text-[13px] font-bold text-blue-300">{!active && <span className="mr-1 text-xs font-normal text-slate-400">당시 가격</span>}{d.price}</div>
        </div>
      </Link>
    </li>)}</ul> : <div className="py-5 text-sm leading-6 text-slate-400">
      {deals === null ? "핫딜을 불러오지 못했어요." : "현재 확인된 핫딜이 없어요."}
      <Link href="/community/hotdeal/write" prefetch={false} className="bd-subtle ml-2 text-blue-300">핫딜 제보 <Glyph name="arrow" size={14}/></Link>
    </div>}
  </section>;
}

export default function HomeFeed({ initialData, today, mode = "home", query = "" }: {
  initialData: HomeFeedData; today: string; mode?: "home" | "community" | "search"; query?: string;
}) {
  const [latest, setLatest] = useState<{ original: HomeFeedData; result: HomeFeedData }>();
  const [tab, setTab] = useState(0);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [expired, setExpired] = useState<string[]>([]);
  const data = latest?.original === initialData ? latest.result : initialData;
  useEffect(() => {
    if (!data.deals?.length) return;
    const deals = data.deals;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const now = Date.now();
      const next = deals.map(d => Date.parse(d.validUntil) - now).filter(ms => ms > 0);
      setExpired(deals.filter(d => Date.parse(d.validUntil) <= now).map(d => d.href));
      if (next.length) timer = setTimeout(check, Math.min(...next) + 100);
    };
    timer = setTimeout(check, 0);
    return () => clearTimeout(timer);
  }, [data]);
  const matching = data.posts.filter(p => !expired.includes(p.href) && tabs[tab][1](p));
  // Leave room for member discussions even when a run of IT news arrives.
  const priority = mode === "home" && tab === 0
    ? matching.filter(p => p.boardKey !== "it" && p.boardKey !== "hotdeal").slice(0, 3) : [];
  const filtered = priority.length ? [...priority, ...matching.filter(p => !priority.includes(p))] : matching;
  const size = mode === "home" ? 12 : 20;
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * size, current * size + size);
  async function refresh() {
    setBusy(true);
    try {
      const r = await fetch("/api/home-feed?q=" + encodeURIComponent(query), { cache: "no-store" });
      if (!r.ok) throw new Error();
      const result: HomeFeedData = await r.json();
      setLatest({ original: initialData, result });
      setError(false);
      setPage(0);
    } catch { setError(true); } finally { setBusy(false); }
  }
  const heading = mode === "search" ? "검색 결과" : mode === "home" ? "커뮤니티" : "최근 게시글";
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2.15fr)_minmax(325px,1fr)]">
    <section className="bd-surface min-w-0" aria-labelledby="home-title">
      <div className="flex items-center justify-between px-4 pb-1 pt-3 sm:px-5">
        <div className="flex items-center gap-2">
          <Glyph name={mode === "search" ? "search" : "chat"} size={24} className="text-[#5da9ff]"/>
          <h1 id="home-title" className="text-xl font-extrabold tracking-tight sm:text-[22px]">{heading}</h1>
          <button aria-label="새 글 불러오기" title="새로고침" onClick={refresh} disabled={busy} className="grid w-9 place-items-center text-slate-400 hover:text-white">
            <Glyph name="refresh" size={16} className={busy ? "motion-safe:animate-spin" : ""}/>
          </button>
        </div>
        {mode === "home" && <Link href="/community" prefetch={false} className="bd-subtle hidden md:inline-flex">게시판 전체 <Glyph name="next" size={15}/></Link>}
        <Link href="/community/free/write" prefetch={false} className="bd-action px-3 md:hidden"><Glyph name="write" size={15}/>글쓰기</Link>
      </div>
      {mode === "search" && <div className="px-4 pt-1 text-sm leading-6 text-slate-300 sm:px-5">
        <strong className="text-blue-300">“{query}”</strong> · 게시판별 최근 12개 글과 핫딜 48개에서 검색
        <Link href={"/prices?q=" + encodeURIComponent(query) + "#registered-products"} className="bd-subtle ml-2 text-blue-300">상품 검색 <Glyph name="arrow" size={14}/></Link>
      </div>}
      <div className="flex gap-4 overflow-x-auto border-b border-[#2a374b] px-4 [scrollbar-width:none] sm:gap-6 sm:px-5">
        {tabs.map(([label], i) => <button key={label} aria-pressed={tab === i} onClick={() => { setTab(i); setPage(0); }}
          className={"shrink-0 border-b-2 text-sm font-semibold " + (tab === i ? "border-[#529dff] text-[#7ebaff]" : "border-transparent text-slate-400 hover:text-white")}>{label}</button>)}
      </div>
      {(error || data.failedCount > 0) && <div role="status" className="flex flex-wrap items-center justify-between bg-amber-400/5 px-4 text-sm text-amber-100">
        {error ? "새 글을 불러오지 못해 이전 목록을 표시합니다." : "일부 게시판을 불러오지 못했습니다."}
        <button onClick={refresh} disabled={busy} className="px-2 font-bold underline">다시 시도</button>
      </div>}
      {priority.length > 0 && current === 0 && <div className="bg-[#192537] px-4 py-2 text-xs font-semibold text-blue-200 sm:px-5">게시판 새 글 우선</div>}
      {visible.length ? <ul className="divide-y divide-white/[.07]">{visible.map(p => <PostRow key={p.href} post={p} today={today}/>)}</ul>
        : <div className="px-5 py-12 text-center text-sm text-slate-300">
          <p>{data.failedCount ? "불러온 목록에서 표시할 글이 없어요." : mode === "search" ? "최근 글 중 일치하는 글이 없어요." : "이 분류에는 아직 새 글이 없어요."}</p>
          <Link href={tabs[tab][2]} prefetch={false} className="bd-subtle mt-2 font-bold text-blue-300">{tab === 4 ? "IT 소식 보기" : "글쓰기"} <Glyph name="arrow" size={16}/></Link>
        </div>}
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 text-sm sm:px-5">
        <Link href="/community/hardware/write?type=question" prefetch={false} className="bd-subtle text-blue-300">하드웨어 질문하기 <Glyph name="arrow" size={15}/></Link>
        {pages > 1 && <div className="flex items-center gap-2 text-slate-300">
          <button aria-label="이전 페이지" disabled={!current} onClick={() => setPage(current - 1)} className="px-2 disabled:opacity-30"><Glyph name="next" className="rotate-180" size={16}/></button>
          <span aria-live="polite" className="text-xs tabular-nums">{current + 1} / {pages}</span>
          <button aria-label="다음 페이지" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)} className="px-2 disabled:opacity-30"><Glyph name="next" size={16}/></button>
        </div>}
      </div>
    </section>
    <aside className="grid min-w-0 gap-4">
      {mode === "home" && <ScoreLink/>}
      <Deals deals={data.deals?.filter(d => !expired.includes(d.href)) ?? null} recent={data.recentDeals} today={today}/>
    </aside>
  </div>;
}
