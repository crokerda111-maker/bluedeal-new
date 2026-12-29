"use client";

import BoardPostList, { includesQuery } from "./BoardPostList";
import { useEffect, useRef, useState, type FormEvent } from "react";
import CommunityPolicyNotice from "./CommunityPolicyNotice";
import MemberWriteGate, { useWriterNickname, WriterNicknameEditor } from "./MemberWriteGate";
import PostLoadError from "./PostLoadError";
import { POST_LIMITS } from "../lib/postInput";
import type { Post } from "../lib/postTypes";
import { apiCreatePost, apiListPosts, postErrorMessage } from "../lib/postsClient";

function IssueWriterIdentity() {
  const name = useWriterNickname();
  return <div className="mb-3 flex items-center justify-between gap-3">
    <input type="hidden" name="authorName" value={name} />
    <span className="min-w-0 text-sm text-white/80 [overflow-wrap:anywhere]">{name}</span>
    <WriterNicknameEditor />
  </div>;
}

const fieldClass = "min-w-0 rounded-lg border border-[#35445c] bg-[#0c111a] px-3 py-2 text-base text-white placeholder:text-white/60 focus-visible:outline-2 focus-visible:outline-[#5da9ff]";

export default function IssueFeed({ title, description, initialPosts, initialFailure = false, initialQuery = "" }: {
  title: string; description: string; initialPosts?: Post[]; initialFailure?: boolean; initialQuery?: string;
}) {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [posts, setPosts] = useState<Post[] | null>(initialPosts ?? null);
  const [recentPosts, setRecentPosts] = useState<Post[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState(initialFailure);
  const [feedback, setFeedback] = useState<{ error?: string; status?: string }>({});
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialPosts !== undefined && attempt === 0) return;
    let active = true;
    apiListPosts("issue")
      .then(rows => { if (active) setPosts(rows); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [attempt, initialPosts]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || submitting.current) return;

    submitting.current = true;
    setSaving(true);
    setFeedback({});
    try {
      const authorName = new FormData(event.currentTarget).get("authorName")?.toString();
      const post = await apiCreatePost({ boardKey: "issue", type: "general", content, authorName });
      setRecentPosts(current => [post, ...current]);
      setDraft("");
      setQuery("");
      setFeedback({ status: "이슈를 등록했습니다." });
      input.current?.focus();
    } catch (error) {
      setFeedback({ error: postErrorMessage(error) });
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const recentIds = new Set(recentPosts.map(post => post.id));
  const normalizedQuery = query.trim().toLowerCase();
  const visiblePosts = [...recentPosts, ...(posts ?? []).filter(post => !recentIds.has(post.id))]
    .filter(post => post.boardKey === "issue" && !post.isPrivate && includesQuery(post, normalizedQuery));

  return (
    <div className="space-y-4">
      <section className="bd-surface-md p-4 sm:px-5" aria-labelledby="issue-title">
        <h1 id="issue-title" className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm text-white/75">{description}</p>
        <div className="mt-2 space-y-2">
          <CommunityPolicyNotice />
          <MemberWriteGate nextPath="/community/issue">
            <form aria-busy={saving} onSubmit={submit}>
              <IssueWriterIdentity />
              <label htmlFor="issue-line" className="sr-only">한 줄 이슈</label>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <input
                  ref={input}
                  id="issue-line"
                  className={fieldClass}
                  type="text"
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  maxLength={POST_LIMITS.issueLine}
                  required
                  readOnly={saving}
                  enterKeyHint="send"
                  placeholder="제품·버전, 증상 또는 해결 방법"
                  aria-describedby="issue-line-limit"
                />
                <button
                  type="submit"
                  disabled={saving || !draft.trim()}
                  className="min-h-11 rounded-lg bg-[#2165df] px-4 text-sm font-semibold text-white hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5da9ff] disabled:opacity-60"
                >
                  {saving ? "등록 중" : "등록"}
                </button>
              </div>
              <div className="mt-2 flex items-start justify-between gap-2 text-xs">
                <div>
                  {feedback.error ? <p role="alert" className="text-red-200">{feedback.error}</p> : null}
                  <p role="status" className="text-[#82bdff]">{feedback.status}</p>
                </div>
                <p id="issue-line-limit" className="shrink-0 text-white/70">{draft.length}/{POST_LIMITS.issueLine}자</p>
              </div>
            </form>
          </MemberWriteGate>
        </div>
      </section>

      <section className="bd-surface-md" aria-labelledby="issue-list">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29364a] p-4 sm:px-5">
          <h2 id="issue-list" className="font-semibold">최근 이슈</h2>
          <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">
            <input
              type="search"
              aria-label="이슈 검색"
              className={`${fieldClass} grow sm:w-64 sm:text-sm`}
              value={query}
              onChange={event => setQuery(event.target.value)}
              maxLength={100}
              placeholder="내용·닉네임 검색"
            />
            {normalizedQuery ? <button type="button" onClick={() => setQuery("")} className="shrink-0 text-sm font-medium text-[#82bdff] hover:underline">초기화</button> : null}
          </div>
        </div>

        {loadError ? <div className="p-4"><PostLoadError onRetry={() => {
          setLoadError(false);
          setPosts(null);
          setAttempt(count => count + 1);
        }} /></div> : null}
        {!posts && !loadError ? <p role="status" className="p-5 text-sm text-white/70">이슈를 불러오는 중입니다.</p> : null}
        {!loadError && posts && !visiblePosts.length ? (
          <p role="status" className="p-5 text-sm text-white/70">{normalizedQuery ? "검색 결과가 없습니다." : "아직 등록된 이슈가 없습니다."}</p>
        ) : null}
        {visiblePosts.length ? (
          <BoardPostList posts={visiblePosts} board={{ key: "issue", slug: "issue", title }} />
        ) : null}
      </section>
    </div>
  );
}
