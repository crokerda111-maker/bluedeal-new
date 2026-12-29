"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { boardKeyToPath, getBoardByKey, POST_TYPE_LABEL } from "../lib/boardConfig";
import type { BoardKey, Post } from "../lib/postTypes";
import { ApiError, apiAdminStatus, apiGetPost } from "../lib/postsClient";
import { issuePostTitle } from "../lib/postInput";
import { formatKoreanDate } from "../lib/postStorage";
import { isHttpUrl } from "./SmartLink";
import PostContentLink from "./PostContentLink";
import PostAffiliateNotice from "./PostAffiliateNotice";
import LinkifiedText from "./LinkifiedText";
import PostDetailError from "./PostDetailError";
import HotdealTerms from "./HotdealTerms";
import HotdealPhoto from "./HotdealPhoto";
import { HOTDEAL_CATEGORIES, hotdealCategory, hotdealPrice, isHotdealAuthor } from "../lib/hotdeal";
import CommunityReplies from "./CommunityReplies";
import { dealPhoto } from "../lib/hotdealImages";

function ExtraRow({ label, value, linkInfo }: { label: string; value: unknown; linkInfo: Post["linkInfo"] }) {
  if (value === undefined || value === null || value === "") return null;
  const text = String(value).trim();
  const isLink = isHttpUrl(text) || text.startsWith("/go/");
  return (
    <div className="flex flex-col gap-1 text-sm sm:flex-row sm:gap-3">
      <div className="[overflow-wrap:anywhere] sm:w-28 sm:shrink-0 text-white/70">{label}</div>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere] text-white/80">
        {isLink ? (
          <PostContentLink href={text} info={linkInfo}>
            {text}
          </PostContentLink>
        ) : (
          text
        )}
      </div>
    </div>
  );
}

export default function BoardPostDetail({ boardKey, postId, initialPost }: {
  boardKey: Exclude<BoardKey, "inquiry">;
  postId: string;
  initialPost: Post | null;
}) {
  const board = getBoardByKey(boardKey);
  const [post, setPost] = useState(initialPost);
  const listHref = boardKey === "it" && post?.type === "pick" ? "/it?section=pick" : boardKeyToPath(boardKey);
  const [loading, setLoading] = useState(!initialPost);
  const [loadError, setLoadError] = useState<{ status?: number } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // 관리자 로그인 상태 확인 (서버가 쿠키로 판별)
    apiAdminStatus()
      .then((admin) => {
        if (cancelled) return;
        setIsAdmin(admin);
      })
      .catch(() => {
        if (cancelled) return;
        setIsAdmin(false);
      });

    if (initialPost && attempt === 0) return () => { cancelled = true; };

    apiGetPost(postId)
      .then((p) => {
        if (cancelled) return;
        setPost(p);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setPost(null);
        setLoadError({ status: e instanceof ApiError ? e.status : undefined });
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [postId, initialPost, attempt]);

  const labelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of board?.extraFields ?? []) m.set(f.key, f.label.replace("(선택)", ""));
    // 자주 보이는 키는 보정
    m.set("rating", "만족도");
    m.set("notesSource", "후기·상품 출처");
    m.set("comparisonSource", "비교 가격 출처");
    return m;
  }, [board]);

  const extraEntries = useMemo(() => {
    return Object.entries(post?.extra ?? {}).flatMap(([key, value]) => {
      if (post?.hotdeal && ["dealLink", "store", "price"].includes(key)) return [];
      if (post?.hotdeal?.sourceReview && key === "notesSource") return [];
      if (post?.boardKey === "hotdeal" && key === "category" && value) {
        return [[key, HOTDEAL_CATEGORIES.find(item => item.value === hotdealCategory(value))?.label] as const];
      }
      const option = board?.extraFields?.find(field => field.key === key)?.options?.find(item => item.value === value);
      return [[key, option?.label ?? value] as const];
    });
  }, [board, post]);

  if (!board || board.group === "inquiry") return null;

  if (loading && !post) {
    return (
      <div className="bd-surface-md p-6" role="status" aria-live="polite">
        <div className="text-lg font-semibold">불러오는 중...</div>
        <div className="mt-2 text-sm text-white/70">게시글을 불러오고 있습니다.</div>
        <Link className="mt-4 inline-block text-sm text-[#82bdff] hover:underline" href={listHref}>
          목록으로
        </Link>
      </div>
    );
  }

  if (!post || post.id !== postId || post.boardKey !== board.key || post.isPrivate) {
    return <PostDetailError missing={!loadError || loadError.status === 404} onRetry={() => { setLoadError(null); setLoading(true); setAttempt(value => value + 1); }} backHref={listHref} backLabel="목록으로" />;
  }

  const photo = board.key === "hotdeal" ? dealPhoto(post) : null;
  const summaryPrice = board.key === "hotdeal" ? hotdealPrice(post) : "";
  const author = board.key === "hotdeal" && !post.hotdeal && isHotdealAuthor(post.authorName)
    ? "커뮤니티 회원" : post.authorName || "익명";
  const type = board.key === "hotdeal" ? (post.hotdeal ? "가격 확인" : "회원 제보") :
    board.key === "it" && post.type === "general" ? "뉴스" : POST_TYPE_LABEL[post.type];
  const title = board.key === "issue" && post.title === issuePostTitle(post.content) ? "한 줄 이슈" : post.title;

  return (
    <div className="min-w-0 space-y-4">
      <article className="bd-surface-md min-w-0">
        <div className="border-b border-[#29364a] p-4 sm:px-6 sm:py-5">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <Link href={listHref} prefetch={false} className="inline-flex items-center gap-1.5 font-semibold text-[#82bdff] hover:underline">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
              {board.title} 목록
            </Link>
            <span className="rounded bg-slate-400/10 px-2 py-0.5 text-xs font-medium text-slate-300">{type}</span>
            {isAdmin ? (
              <Link href={"/admin/edit/" + encodeURIComponent(post.id)} prefetch={false}
                className="ml-auto rounded-md border border-slate-600 px-3 py-1 text-xs text-slate-200 hover:bg-white/10">
                수정
              </Link>
            ) : null}
          </div>
          <h1 className="text-xl font-bold leading-snug tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{title}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 sm:text-sm">
            <span className="font-medium text-slate-200 [overflow-wrap:anywhere]">{author}</span>
            <time dateTime={post.createdAt} className="tabular-nums">{formatKoreanDate(post.createdAt)}</time>
          </div>
        </div>

        <div className="min-w-0 px-4 pb-5 pt-1 sm:px-6 sm:pb-6">
          <PostAffiliateNotice info={post.linkInfo} compact={board.key === "hotdeal"} />
          {board.key === "hotdeal" ? (
            <p className="mt-3 text-sm text-slate-300 [overflow-wrap:anywhere]">
              {summaryPrice ? (
                <><strong className="mr-2 text-2xl font-bold tabular-nums text-[#82bdff]">{summaryPrice}</strong>{post.hotdeal ? "확인 당시 배송비 포함" : "제보 가격"}</>
              ) : "가격 미기재"}
            </p>
          ) : null}
          {photo ? (
            <div className="mt-4 grid min-w-0 items-start gap-x-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
              <figure className="mx-auto w-full max-w-sm">
                <HotdealPhoto src={photo} alt={post.title + " 상품 대표 사진"} detail />
                <figcaption className="mt-2 text-xs text-slate-400">판매처 대표 사진 · 구성과 색상은 구매 옵션을 확인하세요.</figcaption>
              </figure>
              <div className="min-w-0 lg:-mt-4"><HotdealTerms post={post} /></div>
            </div>
          ) : post.hotdeal ? <HotdealTerms post={post} /> : null}
          <LinkifiedText text={post.content} linkInfo={post.linkInfo} className="mt-4 whitespace-pre-wrap text-base leading-7 text-slate-200 [overflow-wrap:anywhere]" />

          {extraEntries.length ? (
            <section className="mt-5 border-t border-[#29364a] pt-4" aria-label="추가 정보">
              <h2 className="text-sm font-semibold text-slate-200">추가 정보</h2>
              <div className="mt-3 space-y-2">
                {extraEntries.map(([k, v]) => (
                  <ExtraRow key={k} label={labelMap.get(k) ?? k} value={v} linkInfo={post.linkInfo} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </article>

      <CommunityReplies postId={post.id} boardKey={board.key} />

      <div className="flex items-center justify-between gap-3 text-sm">
        <Link href={listHref} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border border-[#35445c] px-4 text-slate-200 hover:bg-white/5">목록으로</Link>
        <Link href={board.key === "issue" ? listHref + "#issue-title" : boardKeyToPath(boardKey) + "/write"} prefetch={false}
          className="inline-flex min-h-11 items-center rounded-lg bg-[#2165df] px-4 font-semibold text-white hover:bg-blue-600">
          {board.key === "hotdeal" ? "핫딜 제보" : "글쓰기"}
        </Link>
      </div>
    </div>
  );
}
