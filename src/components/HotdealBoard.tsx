"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HOTDEAL_CATEGORIES, coupangDealGroup, hotdealCategory, hotdealPrice, isActiveHotdeal, isFeaturedHotdeal, isHotdealAuthor, isRecommendedHotdeal, publicHotdealSourceName } from "../lib/hotdeal";
import type { HotdealCategory } from "../lib/hotdeal";
import { dealPhoto } from "../lib/hotdealImages";
import type { Post } from "../lib/postTypes";
import { ApiError, apiListHotdealPage } from "../lib/postsClient";
import { formatKoreanDate } from "../lib/postStorage";
import PostLoadError from "./PostLoadError";
import { ReplyCount } from "./BoardPostList";
import HotdealPhoto from "./HotdealPhoto";

const FILTERS = [
  { value: "all", label: "전체" },
  { value: "active", label: "진행 중" },
  { value: "popular", label: "인기" },
  { value: "community", label: "회원 제보" },
  { value: "coupang-low", label: "쿠팡 특가" },
  { value: "records", label: "이전 기록" },
] as const;

type Tab = typeof FILTERS[number]["value"];

const COUPANG_SECTIONS = [
  { group: "lowest", label: "관측 최저가" },
  { group: "current", label: "현재 확인한 쿠팡 특가" },
  { group: "archive", label: "이전 쿠팡 특가 기록" },
] as const;

function isPublicDeal(post: Post) {
  return post.boardKey === "hotdeal" && !post.isPrivate;
}

function DealRow({ post, now }: { post: Post; now: number }) {
  const deal = post.hotdeal;
  const active = !!deal && isActiveHotdeal(deal, now);
  const ended = !!deal && now >= Date.parse(deal.validUntil);
  const recommended = isRecommendedHotdeal(deal, now);
  const curated = !recommended && isFeaturedHotdeal(deal, now) ? deal.sourceReview : undefined;
  const sourceName = publicHotdealSourceName(curated);
  const category = HOTDEAL_CATEGORIES.find(item => item.value === hotdealCategory(post.extra?.category))?.label;
  const price = hotdealPrice(post);
  const author = !deal && isHotdealAuthor(post.authorName) ? "커뮤니티 회원" : post.authorName || "익명";
  const date = deal?.checkedAt ?? post.createdAt;
  const badge = !deal ? "회원 제보" : ended ? "종료" : !active ? "가격 재확인 필요" :
    recommended ? (deal.lowestIn30Days ? "30일 관측 최저" : "최저가 근처 확인") :
    deal.coupangTrackedLow ? "로우차트 관측 최저" : sourceName ? sourceName + " 소개가" :
    curated ? "특가 소개" : "비교 근거 미확인";

  return (
    <li>
      <Link href={"/community/hotdeal/" + encodeURIComponent(post.id)} prefetch={false}
        className="group grid min-w-0 grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-3 outline-offset-[-3px] hover:bg-white/[0.035] sm:grid-cols-[6rem_minmax(0,1fr)_8rem] sm:gap-x-4 sm:px-5">
        <HotdealPhoto src={dealPhoto(post)} alt="" />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300 [overflow-wrap:anywhere]">
            <span className="rounded bg-slate-400/10 px-1.5 py-0.5">{category}</span>
            {typeof post.extra?.store === "string" ? <span>{post.extra.store}</span> : null}
            <span className={recommended ? "font-semibold text-emerald-300" : ended ? "text-slate-400" : "text-[#82bdff]"}>{badge}</span>
          </div>
          <div className="flex min-w-0 items-baseline gap-2">
            <p title={post.title} className="line-clamp-2 min-w-0 text-sm font-semibold leading-5 text-slate-100 [overflow-wrap:anywhere] group-hover:text-[#82bdff] sm:block sm:truncate">{post.title}</p>
            <ReplyCount count={post.replyCount} />
          </div>
          {deal ? <p className="hidden truncate text-xs text-slate-300 sm:block">{deal.option} · {deal.conditions}</p> : null}
          <p className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-400 [overflow-wrap:anywhere]">
            <span>{author}</span>
            <time dateTime={date} className="tabular-nums">{deal ? "확인 " : ""}{formatKoreanDate(date)}</time>
            {post.hotdealClicks ? <span>판매처 이동 {post.hotdealClicks.toLocaleString("ko-KR")}회</span> : null}
          </p>
        </div>
        <div className="col-start-2 flex flex-wrap items-baseline gap-x-2 text-xs text-slate-400 [overflow-wrap:anywhere] sm:col-auto sm:block sm:text-right">
          {price ? <>
            <strong className={"text-base tabular-nums sm:block " + (active ? "text-[#82bdff]" : "text-slate-200")}>{price}</strong>
            <span>{active ? "배송비 포함" : deal ? "이전 확인가" : "제보 가격"}</span>
          </> : "가격 미기재"}
        </div>
      </Link>
    </li>
  );
}

function DealList({ posts, now }: { posts: Post[]; now: number }) {
  return (
    <ul className="bd-surface-md divide-y divide-[#29364a]">
      {posts.map(post => <DealRow key={post.id} post={post} now={now} />)}
    </ul>
  );
}

type Props = {
  initialPosts?: Post[];
  initialNextCursor?: string | null;
  initialNow?: number;
  initialFailure?: boolean;
  initialTab?: string;
  initialQuery?: string;
};

export default function HotdealBoard({
  initialPosts, initialNextCursor = null, initialNow = 0, initialFailure = false, initialTab = "", initialQuery = "",
}: Props) {
  const [tab, setTab] = useState<Tab>(() => FILTERS.find(item => item.value === initialTab)?.value ?? "all");
  const [category, setCategory] = useState<HotdealCategory | "">(() => HOTDEAL_CATEGORIES.find(item => item.value === initialTab)?.value ?? "");
  const [query, setQuery] = useState(initialQuery);
  const [posts, setPosts] = useState<Post[]>(() => initialPosts?.filter(isPublicDeal) ?? []);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [historyState, setHistoryState] = useState<"idle" | "loading" | "error" | "stale">("idle");
  const [status, setStatus] = useState<"loading" | "ready" | "error">(initialFailure ? "error" : initialPosts ? "ready" : "loading");
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    if (window.location.hash !== "#coupang-low") return;
    const select = window.setTimeout(() => setTab("coupang-low"), 0);
    return () => window.clearTimeout(select);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (initialPosts === undefined || attempt > 0) apiListHotdealPage().then(({ posts, nextCursor }) => {
      if (cancelled) return;
      setPosts(posts.filter(isPublicDeal));
      setNextCursor(nextCursor);
      setNow(Date.now());
      setStatus("ready");
    }).catch(() => { if (!cancelled) setStatus("error"); });
    const clock = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => { cancelled = true; window.clearInterval(clock); };
  }, [attempt, initialPosts]);

  async function loadOlder() {
    if (!nextCursor || historyState === "loading") return;
    setHistoryState("loading");
    try {
      const page = await apiListHotdealPage(nextCursor);
      setPosts(current => {
        const known = new Set(current.map(post => post.id));
        return [...current, ...page.posts.filter(post => isPublicDeal(post) && !known.has(post.id))];
      });
      setNextCursor(page.nextCursor);
      setHistoryState("idle");
    } catch (error) {
      setHistoryState(error instanceof ApiError && error.status === 409 ? "stale" : "error");
    }
  }

  const term = query.trim().toLowerCase();
  const filtering = !!term || !!category || tab !== "all";
  const filtered = posts.filter(post => {
    if (category && hotdealCategory(post.extra?.category) !== category) return false;
    if (tab === "active" && !(post.hotdeal && isActiveHotdeal(post.hotdeal, now))) return false;
    if (tab === "community" && post.hotdeal) return false;
    if (tab === "records" && !(post.hotdeal && now >= Date.parse(post.hotdeal.validUntil))) return false;
    if (tab === "popular" && !(isFeaturedHotdeal(post.hotdeal, now) && post.hotdealClicks)) return false;
    if (tab === "coupang-low" && !coupangDealGroup(post, now)) return false;
    return !term || [post.title, post.extra?.store, post.hotdeal?.option, post.content].join(" ").toLowerCase().includes(term);
  });
  if (tab === "popular") filtered.sort((a, b) => (b.hotdealClicks ?? 0) - (a.hotdealClicks ?? 0));

  return (
    <div className="space-y-3">
      <section className="bd-surface-md p-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">핫딜</h1>
          <Link href="/community/hotdeal/write" prefetch={false} className="inline-flex min-h-11 items-center rounded-lg bg-[#2165df] px-4 text-sm font-semibold text-white hover:bg-blue-600">
            핫딜 제보
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1" role="group" aria-label="핫딜 보기">
            {FILTERS.map(({ value, label }) => (
              <button key={value} id={value === "coupang-low" ? value : undefined} type="button" aria-pressed={tab === value}
                onClick={() => setTab(value)} className={"rounded-lg px-3 py-1.5 text-sm font-medium " +
                  (tab === value ? "bg-blue-400/15 text-blue-200" : "text-slate-300 hover:bg-white/5")}>{label}</button>
            ))}
          </div>
          <div className="flex w-full min-w-0 items-center gap-2 sm:max-w-md">
            <select aria-label="핫딜 분류" value={category} onChange={event => setCategory(event.target.value as HotdealCategory | "")}
              className="shrink-0 rounded-lg border border-[#35445c] bg-[#0c111a] px-2 py-2 text-sm text-white">
              <option value="">모든 분류</option>
              {HOTDEAL_CATEGORIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <input type="search" aria-label="핫딜 검색" value={query} maxLength={100}
              onChange={event => setQuery(event.target.value)} placeholder="상품명, 판매처, 옵션 검색"
              className="min-w-0 grow rounded-lg border border-[#35445c] bg-[#0c111a] px-3 text-base text-white placeholder:text-slate-400 sm:text-sm" />
          </div>
        </div>
        {tab === "coupang-low" ? <p className="mt-3 text-sm text-slate-300">동일 옵션의 관측 가격과 쿠팡 판매가를 비교해요. 상세 글에서 배송비와 할인 조건을 확인하세요.</p> : null}
        {tab === "popular" ? <p className="mt-3 text-sm text-slate-300">진행 중인 추천 딜을 판매처 이동 횟수순으로 보여드려요.</p> : null}
        {status === "ready" ? (
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#29364a] pt-3 text-xs text-slate-400">
            <p role="status">불러온 {posts.length}건 중 {filtered.length}건</p>
            {filtering ? <button type="button" onClick={() => { setQuery(""); setCategory(""); setTab("all"); }}
              className="text-sm font-medium text-[#82bdff] hover:underline">초기화</button> : <span>최신순</span>}
          </div>
        ) : null}
      </section>

      {status === "error" ? (
        <PostLoadError onRetry={() => { setStatus("loading"); setAttempt(value => value + 1); }} />
      ) : status === "loading" ? (
        <p className="bd-surface-md p-6 text-sm text-slate-300" role="status">핫딜을 불러오고 있어요.</p>
      ) : filtered.length && tab === "coupang-low" ? (
        COUPANG_SECTIONS.map(({ group, label }) => {
          const entries = filtered.filter(post => coupangDealGroup(post, now) === group);
          return entries.length ? (
            <section key={group} aria-label={label} className="space-y-2">
              <h2 className="text-lg font-semibold">{label}</h2>
              <DealList posts={entries} now={now} />
            </section>
          ) : null;
        })
      ) : filtered.length ? (
        <DealList posts={filtered} now={now} />
      ) : (
        <p className="bd-surface-md p-6 text-center text-sm text-slate-300" role="status">{filtering ? "조건에 맞는 핫딜이 없어요." : "아직 등록된 핫딜이 없어요."}</p>
      )}
      {status === "ready" && nextCursor ? (
        <div className="text-center">
          {historyState === "error" ? <p role="status" className="mb-2 text-sm">이전 글을 불러오지 못했습니다.</p> : null}
          <button type="button" disabled={historyState === "loading"} onClick={historyState === "stale" ? () => {
            setHistoryState("idle");
            setStatus("loading");
            setAttempt(value => value + 1);
          } : loadOlder} className="min-h-11 rounded-xl border border-white/20 px-4 text-sm text-white/85 hover:bg-white/10">
            {historyState === "loading" ? "불러오는 중" : historyState === "stale" ? "목록 새로 불러오기" : "이전 글 더 보기"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
