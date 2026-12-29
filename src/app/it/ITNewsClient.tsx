"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IT_BOARD, getTypeOptionsForBoard } from "../../lib/boardConfig";
import type { Post } from "../../lib/postTypes";
import { apiListPosts } from "../../lib/postsClient";
import BoardPostList, { includesQuery } from "../../components/BoardPostList";
import PostLoadError from "../../components/PostLoadError";

function ITNewsContent({ initialPosts, initialFailure }: { initialPosts: Post[]; initialFailure: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const section = searchParams.get("section") === "pick" ? "pick" : "news";
  const [q, setQ] = useState(() => searchParams.get("q")?.trim().slice(0, 100) ?? "");
  const [status, setStatus] = useState<"loading" | "error" | "ready">(initialFailure ? "error" : "ready");

  useEffect(() => {
    if (status !== "loading") return;
    let cancelled = false;
    apiListPosts("it")
      .then(data => {
        if (cancelled) return;
        setPosts(data);
        setStatus("ready");
      })
      .catch(() => { if (!cancelled) setStatus("error"); });
    return () => { cancelled = true; };
  }, [status]);

  const query = q.trim().toLowerCase();
  const filtered = useMemo(() => posts.filter(post =>
    post.boardKey === "it" && !post.isPrivate &&
    (section === "pick" ? post.type === "pick" : post.type !== "pick") && includesQuery(post, query)),
  [posts, query, section]);

  return (
    <section className="bd-surface-md min-w-0" aria-labelledby="it-title">
      <div className="flex items-center justify-between gap-3 p-4 sm:px-5">
        <div>
          <h1 id="it-title" className="text-xl font-bold tracking-tight sm:text-2xl">{IT_BOARD.title}</h1>
          <p className="mt-1 text-sm text-slate-400">{IT_BOARD.description}</p>
        </div>
        <Link href="/it/write" prefetch={false}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-[#2165df] px-4 text-sm font-semibold text-white hover:bg-blue-600">
          글쓰기
        </Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pb-3 sm:px-5">
        <div role="group" aria-label="IT 소식 분류" className="flex flex-wrap gap-1">
          {getTypeOptionsForBoard(IT_BOARD).map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={section === value}
              onClick={() => router.replace("/it?section=" + value, { scroll: false })}
              className={"rounded-lg px-3 py-1.5 text-sm font-medium " + (section === value
                ? "bg-blue-400/15 text-blue-200" : "text-slate-300 hover:bg-white/5")}>
              {label}
            </button>
          ))}
        </div>
        <input type="search" aria-label="IT 소식 검색" maxLength={100} value={q}
          onChange={event => setQ(event.target.value)} placeholder="제목, 본문, 작성자, 태그 검색"
          className="min-w-0 grow rounded-lg border border-[#35445c] bg-[#0c111a] px-3 text-base text-white placeholder:text-slate-400 sm:max-w-xs sm:text-sm" />
      </div>

      {status === "error" ? <div className="px-4 pb-4"><PostLoadError onRetry={() => setStatus("loading")} /></div> :
        status === "loading" ? <p role="status" className="p-6 text-sm text-slate-300">글을 불러오고 있어요.</p> : (
        <>
          <div className="flex min-h-10 items-center justify-between gap-3 border-y border-[#29364a] bg-black/10 px-4 text-xs text-slate-400 sm:px-5">
            <p role="status">{query ? "검색 결과 " + filtered.length + "건 · 최근 50개 글 기준" : "최신 글 " + filtered.length + "건"}</p>
            {query ? <button type="button" onClick={() => setQ("")} className="font-medium text-[#82bdff] hover:underline">초기화</button> : <span>최신순</span>}
          </div>
          {filtered.length ? <BoardPostList posts={filtered} board={IT_BOARD} /> : (
            <p className="p-7 text-center text-sm text-slate-300">{query ? "조건에 맞는 글이 없어요." : "아직 등록된 글이 없어요."}</p>
          )}
        </>
      )}
    </section>
  );
}

export default function ITNewsPage({ initialPosts, initialFailure }: { initialPosts: Post[]; initialFailure: boolean }) {
  return (
    <Suspense fallback={<div className="bd-surface-md p-6 text-sm text-white/60">IT 소식을 불러오는 중...</div>}>
      <ITNewsContent initialPosts={initialPosts} initialFailure={initialFailure} />
    </Suspense>
  );
}
