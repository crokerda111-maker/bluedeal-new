"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getCommunityBoard, getTypeOptionsForBoard } from "../../../lib/boardConfig";
import type { Post, PostType } from "../../../lib/postTypes";
import { apiListPosts } from "../../../lib/postsClient";
import BoardPostList, { includesQuery } from "../../../components/BoardPostList";
import PostLoadError from "../../../components/PostLoadError";

type Props = {
  boardSlug: string;
  initialPosts: Post[];
  initialFailure: boolean;
  initialQuery: string;
  initialType: string;
};

export default function CommunityBoard({ boardSlug, initialPosts, initialFailure, initialQuery, initialType }: Props) {
  const board = getCommunityBoard(boardSlug);
  const typeOptions = getTypeOptionsForBoard(board);
  const [typeFilter, setTypeFilter] = useState<"all" | PostType>(() =>
    typeOptions.find(option => option.value === initialType)?.value ?? "all");
  const [query, setQuery] = useState(initialQuery);
  const [posts, setPosts] = useState(initialPosts);
  const [status, setStatus] = useState<"loading" | "error" | "ready">(initialFailure ? "error" : "ready");

  useEffect(() => {
    if (status !== "loading" || !board) return;
    let cancelled = false;
    apiListPosts(board.key)
      .then(data => {
        if (cancelled) return;
        setPosts(data);
        setStatus("ready");
      })
      .catch(() => { if (!cancelled) setStatus("error"); });
    return () => { cancelled = true; };
  }, [board, status]);

  const term = query.trim().toLowerCase();
  const filtered = useMemo(() => posts.filter(post =>
    post.boardKey === board?.key && !post.isPrivate &&
    (typeFilter === "all" || post.type === typeFilter) && includesQuery(post, term)),
  [board, posts, term, typeFilter]);

  if (!board) return <Link href="/community">커뮤니티로 돌아가기</Link>;

  const base = "/community/" + board.slug;
  const filtering = !!term || typeFilter !== "all";
  return (
    <section className="bd-surface-md min-w-0" aria-labelledby="board-title">
      <div className="flex items-center justify-between gap-3 p-4 sm:px-5">
        <div>
          <h1 id="board-title" className="text-xl font-bold tracking-tight sm:text-2xl">{board.title}</h1>
          <p className="mt-1 text-sm text-slate-400">{board.description}</p>
        </div>
        <Link href={base + "/write" + (typeFilter === "all" ? "" : "?type=" + typeFilter)} prefetch={false}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#2165df] px-4 text-sm font-semibold text-white hover:bg-blue-600">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4"/></svg>
          글쓰기
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pb-3 sm:px-5">
        {typeOptions.length > 1 ? (
          <div role="group" aria-label="말머리 필터" className="flex flex-wrap items-center gap-1">
            {[{ value: "all" as const, label: "전체" }, ...typeOptions].map(option =>
              <button type="button" key={option.value} aria-pressed={typeFilter === option.value}
                onClick={() => setTypeFilter(option.value)}
                className={"rounded-lg px-3 py-1.5 text-sm font-medium " + (typeFilter === option.value
                  ? "bg-blue-400/15 text-blue-200" : "text-slate-300 hover:bg-white/5")}>
                {option.label}
              </button>
            )}
          </div>
        ) : null}
        <input type="search" aria-label="게시판 검색" maxLength={100} value={query}
          onChange={event => setQuery(event.target.value)} placeholder="제목, 본문, 작성자 검색"
          className="min-w-0 grow rounded-lg border border-[#35445c] bg-[#0c111a] px-3 text-base text-white placeholder:text-slate-400 sm:max-w-xs sm:text-sm" />
      </div>

      {status === "error" ? <div className="px-4 pb-4"><PostLoadError onRetry={() => setStatus("loading")} /></div> :
        status === "loading" ? <p role="status" className="p-6 text-sm text-slate-300">글을 불러오고 있어요.</p> : (
        <>
          <div className="flex min-h-10 items-center justify-between gap-3 border-y border-[#29364a] bg-black/10 px-4 text-xs text-slate-400 sm:px-5">
            <p role="status">{filtering ? "검색 결과 " + filtered.length + "건 · 최근 50개 글 기준" : "최신 글 " + filtered.length + "건"}</p>
            {filtering ? <button type="button" onClick={() => { setQuery(""); setTypeFilter("all"); }}
              className="shrink-0 font-medium text-[#82bdff] hover:underline">초기화</button> : <span>최신순</span>}
          </div>

          {filtered.length ? (
            <BoardPostList posts={filtered} board={board} />
          ) : (
            <div className="p-7 text-center">
              <p className="text-sm text-slate-300">{filtering ? "조건에 맞는 글이 없어요." : "아직 등록된 글이 없어요."}</p>
              <Link href={base + "/write"} prefetch={false} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#82bdff] hover:underline">{board.title} 글쓰기</Link>
            </div>
          )}
        </>
      )}
    </section>
  );
}
