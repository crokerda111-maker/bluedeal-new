"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  getCommunityBoard,
  getTypeOptionsForBoard,
  type FieldDef,
} from "../../../../lib/boardConfig";
import type { PostExtra, PostType } from "../../../../lib/postTypes";
import { apiCreatePost, postErrorMessage } from "../../../../lib/postsClient";
import { POST_LIMITS } from "../../../../lib/postInput";
import { useWriterNickname, WriterNicknameEditor } from "../../../../components/MemberWriteGate";
import PostCreatedNotice from "../../../../components/PostCreatedNotice";

function Field({ def, value, onChange }: { def: FieldDef; value: string; onChange: (v: string) => void }) {
  const base =
    "mt-1 w-full rounded-lg border border-[#35445c] bg-[#0c111a] px-3 py-2 text-base sm:text-sm text-white outline-none placeholder:text-white/65 focus:border-[#5da9ff]";
  const id = `f_${def.key}`;
  const optionStyle: CSSProperties = { color: "#000" };

  return (
    <label className="block">
      <span className="block text-sm text-slate-200">
        {def.label}
        {def.required ? <span className="text-[#82bdff]"> *</span> : null}
      </span>

      {def.type === "textarea" ? (
        <textarea
          id={id}
          required={def.required}
          maxLength={POST_LIMITS.extraValue}
          aria-describedby={def.help ? `${id}_help` : undefined}
          rows={4}
          className={base}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={def.placeholder}
        />
      ) : def.type === "select" ? (
        <select id={id} required={def.required} aria-describedby={def.help ? `${id}_help` : undefined} className={base} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="" style={optionStyle}>
            선택
          </option>
          {def.options?.map((o) => (
            <option key={o.value} value={o.value} style={optionStyle}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          required={def.required}
          maxLength={def.type === "number" ? undefined : POST_LIMITS.extraValue}
          aria-describedby={def.help ? `${id}_help` : undefined}
          type={def.type === "number" ? "number" : def.type === "url" ? "url" : "text"}
          className={base}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={def.placeholder}
        />
      )}

      {def.help ? <span id={`${id}_help`} className="mt-1 block text-xs text-slate-400">{def.help}</span> : null}
    </label>
  );
}

export default function CommunityWritePage({ params, searchParams }: {
  params: Promise<{ board: string }>;
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  const { board: boardSlug } = use(params);
  const { type } = use(searchParams);
  return <CommunityWrite key={boardSlug} boardSlug={boardSlug} initialType={typeof type === "string" ? type : ""} />;
}

function CommunityWrite({ boardSlug, initialType }: { boardSlug: string; initialType: string }) {
  const router = useRouter();
  const board = getCommunityBoard(boardSlug);
  const typeOptions = useMemo(() => getTypeOptionsForBoard(board), [board]);

  const [type, setType] = useState<PostType>(() =>
    typeOptions.find(option => option.value === initialType)?.value ?? typeOptions[0]?.value ?? "general");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const authorName = useWriterNickname();
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createdHref, setCreatedHref] = useState<string | null>(null);
  const submissionState = useRef<"idle" | "saving" | "submitted">("idle");

  const requiredExtraKeys = useMemo(() => {
    return (board?.extraFields ?? []).filter((f) => f.required).map((f) => f.key);
  }, [board]);

  if (!board) {
    return (
      <div className="bd-surface-md p-6">
        <div className="text-lg font-semibold">없는 게시판</div>
        <Link className="mt-4 inline-block text-sm text-[#82bdff] hover:underline" href="/community">
          커뮤니티로 돌아가기
        </Link>
      </div>
    );
  }

  const onSubmit = async () => {
    if (submissionState.current !== "idle") return;
    setError(null);
    if (!title.trim()) return setError("제목을 입력하세요.");
    if (!content.trim()) return setError("내용을 입력하세요.");

    for (const k of requiredExtraKeys) {
      if (!String(extra[k] ?? "").trim()) return setError(`${board.extraFields?.find((field) => field.key === k)?.label ?? "필수 항목"}을 입력하거나 선택하세요.`);
    }

    submissionState.current = "saving";
    setSaving(true);
    try {
      const extraPayload: PostExtra = {};
      for (const [k, v] of Object.entries(extra)) {
        if (v === "") continue;
        extraPayload[k] = v;
      }

      const post = await apiCreatePost({
        boardKey: board.key,
        type,
        title,
        content,
        authorName: authorName || "게스트",
        extra: extraPayload,
        isPrivate: false,
        password: null,
      });

      const href = `/community/${board.slug}/${encodeURIComponent(post.id)}`;
      submissionState.current = "submitted";
      setCreatedHref(href);
      router.push(href);
    } catch (error) {
      if (submissionState.current !== "submitted") {
        submissionState.current = "idle";
        setError(postErrorMessage(error));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-white/60">{board.title}</div>
          <h1 className="text-2xl font-semibold tracking-tight">글쓰기</h1>
        </div>
        <Link className="text-sm text-[#82bdff] hover:underline" href={`/community/${board.slug}`}>
          목록으로
        </Link>
      </div>

      <form className="bd-surface-md p-4 sm:p-6" aria-busy={saving} onSubmit={(event) => { event.preventDefault(); void onSubmit(); }}>
        {board.writeHint ? <div className="mb-4 text-sm text-white/70">{board.writeHint}</div> : null}

        <fieldset className="grid min-w-0 gap-4" disabled={saving || createdHref !== null}>
          {/* 작성자 */}
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <label className="block w-full md:max-w-sm">
              <span className="text-sm text-slate-200">작성자(닉네임)</span>
              <input
                value={authorName}
                readOnly
                className="mt-1 w-full rounded-lg border border-[#35445c] bg-[#0c111a] px-3 py-2 text-base sm:text-sm text-white/80 outline-none"
              />
            </label>
            <WriterNicknameEditor />
          </div>

          {/* 말머리 */}
          {typeOptions.length > 1 ? (
            <fieldset>
              <legend className="text-sm text-white/80">말머리</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {typeOptions.map((o) => (
                  <button
                    key={o.value}
                    onClick={() => setType(o.value)}
                    type="button"
                    aria-pressed={type === o.value}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${
                      type === o.value
                        ? "border-[#5da9ff] bg-blue-400/15 text-blue-200"
                        : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                    title={o.hint}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}

          {/* 제목 */}
          <label className="block" htmlFor="post-title">
            <span className="flex justify-between gap-2 text-sm text-slate-200">제목 <span id="title-limit" aria-hidden="true" className="text-xs text-slate-400">{title.length}/{POST_LIMITS.title}자</span></span>
            <input
              required
              id="post-title"
              aria-describedby="title-limit"
              maxLength={POST_LIMITS.title}
              className="mt-1 w-full rounded-lg border border-[#35445c] bg-[#0c111a] px-3 py-2 text-base sm:text-sm text-white outline-none placeholder:text-white/65 focus:border-[#5da9ff]"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목을 입력하세요"
            />
          </label>

          {(board.extraFields ?? []).map((f) => (
            <Field
              key={f.key}
              def={f}
              value={extra[f.key] ?? ""}
              onChange={(v) => setExtra((prev) => ({ ...prev, [f.key]: v }))}
            />
          ))}

          {/* 본문은 게시판별 추가정보를 입력한 뒤 마지막에 작성 */}
          <label className="block" htmlFor="post-content">
            <span className="flex justify-between gap-2 text-sm text-slate-200">내용 <span id="content-limit" aria-hidden="true" className="text-xs text-slate-400">{content.length}/{POST_LIMITS.content}자</span></span>
            <textarea
              required
              id="post-content"
              aria-describedby="content-limit"
              maxLength={POST_LIMITS.content}
              rows={10}
              className="mt-1 w-full rounded-lg border border-[#35445c] bg-[#0c111a] px-3 py-2 text-base sm:text-sm text-white outline-none placeholder:text-white/65 focus:border-[#5da9ff]"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="본문을 입력하세요"
            />
          </label>
        </fieldset>

        <div className="mt-4 grid gap-3">
          {error ? <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</div> : null}
          <PostCreatedNotice href={createdHref} writeHref={`/community/${board.slug}/write`} />

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving || createdHref !== null}
              className="inline-flex items-center justify-center rounded-lg min-h-11 bg-[#2165df] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
            >
              {createdHref ? "등록 완료" : saving ? "저장 중..." : "등록"}
            </button>

            <Link
              href={`/community/${board.slug}`}
              className="inline-flex items-center justify-center rounded-lg min-h-11 border border-[#35445c] px-4 py-2 text-sm font-semibold text-white/90 hover:bg-white/10"
            >
              {createdHref ? "목록으로" : "취소"}
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}
