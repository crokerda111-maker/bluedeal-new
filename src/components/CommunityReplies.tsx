"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { ALL_BOARDS, boardKeyToPath } from "../lib/boardConfig";
import { formatKoreanDate } from "../lib/postStorage";
import type { ReplyPage } from "../lib/replies";
import MemberEntry from "./MemberEntry";
import { useMemberSession } from "./MemberSession";

const button = "min-h-11 rounded-lg px-3 text-sm text-cyan-200 hover:bg-white/5 disabled:opacity-40";

export default function CommunityReplies({ postId, boardKey }: { postId: string; boardKey: string }) {
  const board = ALL_BOARDS.find(item => item.key === boardKey);
  if (!board || board.key === "inquiry" || !/^[a-zA-Z0-9_-]{1,128}$/.test(postId)) return null;
  const path = boardKeyToPath(board.key) + "/" + postId;
  return <Thread key={path} path={path} endpoint={"/api/posts/" + postId + "/replies"} />;
}

function Thread({ path, endpoint }: { path: string; endpoint: string }) {
  const { status, refresh } = useMemberSession();
  const heading = useId();
  const field = useId();
  const [request, setRequest] = useState({ page: 1 });
  const [data, setData] = useState<ReplyPage | null>(null);
  const [failure, setFailure] = useState("");
  const [draft, setDraft] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      try {
        const res = await fetch(endpoint + "?page=" + request.page, { cache: "no-store", signal: controller.signal });
        const body = await res.json();
        if (controller.signal.aborted) return;
        if (res.ok) setData(body);
        else setFailure(body.error || "댓글을 불러오지 못했습니다.");
      } catch {
        if (!controller.signal.aborted) setFailure("댓글을 불러오지 못했습니다.");
      }
    }
    void read();
    return () => controller.abort();
  }, [endpoint, request]);

  function load(page: number, message = "") {
    setConfirm(null);
    setNotice(message);
    setFailure("");
    setError("");
    setData(null);
    setRequest({ page });
  }

  async function submit(replyId?: string) {
    if (pending || !data || (!replyId && !draft.trim())) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(endpoint, {
        method: replyId ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(replyId ? { replyId } : { content: draft }),
      });
      const result = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) refresh();
        if (res.status === 404) load(data.page);
        setError(result.error || "댓글을 처리하지 못했습니다.");
        return;
      }
      if (!replyId) setDraft("");
      load(replyId ? data.page : 1, replyId ? "댓글을 삭제했습니다." : "댓글을 등록했습니다.");
    } catch {
      setError("처리 결과를 확인하지 못했습니다. 댓글을 새로고침해 주세요.");
    } finally {
      setPending(false);
    }
  }

  const loading = !data && !failure;
  return <section className="bd-surface-md mt-5 px-4 py-3 sm:px-6" aria-labelledby={heading}>
    <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1">
      <h2 id={heading} className="font-bold text-white">댓글 {data && <span className="ml-1 text-cyan-300">{data.total.toLocaleString("ko-KR")}</span>}</h2>
      <button type="button" className={button} disabled={loading || pending} onClick={() => load(data?.page ?? request.page)}>
        {failure ? "다시 시도" : "새로고침"}
      </button>
    </div>
    <div aria-live="polite" className="text-sm text-cyan-200">
      {notice && <p className="pt-3">{notice}</p>}
      {loading && <p className="py-5 text-white/70">댓글을 불러오는 중입니다.</p>}
    </div>
    {failure && <p role="alert" className="py-5 text-sm text-red-200">{failure}</p>}
    {data?.total === 0 && <p className="py-5 text-sm text-white/70">아직 댓글이 없습니다.</p>}
    {data && data.total > 0 && <ul className="divide-y divide-white/10">
      {data.replies.map(reply => <li key={reply.id} className="py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <strong className="text-sm text-white">{reply.author}</strong>
          <time dateTime={reply.createdAt} className="text-xs text-white/60">{formatKoreanDate(reply.createdAt)}</time>
          {reply.canDelete && <div className="ml-auto flex items-center text-sm">
            {confirm === reply.id ? <>
              <span className="text-white/80">삭제할까요?</span>
              <button type="button" className={button} disabled={pending} onClick={() => setConfirm(null)}>취소</button>
              <button type="button" className="min-h-11 px-2 text-red-200" disabled={pending} onClick={() => void submit(reply.id)}>삭제 확인</button>
            </> : <button type="button" className="min-h-11 px-2 text-white/65 hover:text-red-200" disabled={pending}
              onClick={() => setConfirm(reply.id)}>삭제</button>}
          </div>}
        </div>
        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-white/90 [overflow-wrap:anywhere]">{reply.content}</p>
      </li>)}
    </ul>}
    {data && data.pages > 1 && <nav className="flex items-center justify-center gap-4 py-2" aria-label="댓글 페이지">
      <button type="button" disabled={pending || data.page === 1} className={button} onClick={() => load(data.page - 1)}>이전</button>
      <span className="text-sm text-white/75">{data.page} / {data.pages}</span>
      <button type="button" disabled={pending || data.page === data.pages} className={button} onClick={() => load(data.page + 1)}>다음</button>
    </nav>}
    {error && <p className="py-2 text-sm text-red-200" role="alert">{error}</p>}
    {status?.state === "ready" && <form className="space-y-2 border-t border-white/10 py-3" onSubmit={event => {
      event.preventDefault();
      void submit();
    }}>
      <label htmlFor={field} className="block text-sm font-semibold text-white">{status.nickname} 님의 댓글</label>
      <textarea id={field} required value={draft} rows={3} maxLength={500} disabled={pending}
        onChange={event => setDraft(event.target.value)} placeholder="의견이나 궁금한 점을 남겨 주세요."
        className="block w-full resize-y rounded-lg border border-white/20 bg-slate-950/60 px-3 py-2 text-base text-white sm:text-sm" />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-white/70">
        <Link href="/community-policy" prefetch={false} className="inline-flex min-h-11 items-center text-cyan-200 underline underline-offset-4">운영정책</Link>
        <span className="ml-auto tabular-nums">{draft.length} / 500</span>
        <button type="submit" disabled={!data || pending || !draft.trim()}
          className="min-h-11 rounded-lg bg-cyan-300 px-4 text-sm font-bold text-slate-950 disabled:opacity-50">댓글 등록</button>
      </div>
    </form>}
    {status?.state === "login" && <p className="border-t border-white/10 pt-2 text-sm text-white/75">
      <Link className="inline-flex min-h-11 items-center font-bold text-cyan-200 underline underline-offset-4"
        href={"/login?next=" + encodeURIComponent(path)}>로그인</Link> 후 댓글을 남길 수 있습니다.
    </p>}
    {status && status.state !== "ready" && status.state !== "login" &&
      <div className="border-t border-white/10 py-3"><MemberEntry nextPath={path} mode="write" /></div>}
  </section>;
}
