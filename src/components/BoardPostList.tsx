import Link from "next/link";
import { labelByType, type BoardDef } from "../lib/boardConfig";
import { issuePostTitle } from "../lib/postInput";
import { formatKoreanDate } from "../lib/postStorage";
import type { Post, PostType } from "../lib/postTypes";

export function includesQuery(post: Post, query: string) {
  return !query || [post.title, post.authorName, post.content, ...Object.values(post.extra ?? {})]
    .some(value => String(value ?? "").toLowerCase().includes(query));
}

function labelColor(type: PostType) {
  if (type === "question" || type === "news") return "bg-blue-400/10 text-blue-200";
  if (type === "tip") return "bg-emerald-400/10 text-emerald-200";
  if (type === "pick") return "bg-amber-400/10 text-amber-200";
  return "bg-slate-400/10 text-slate-300";
}

export function ReplyCount({ count }: { count?: number }) {
  if (!count || count < 1) return null;
  return (
    <span className="shrink-0 text-xs font-semibold tabular-nums text-[#82bdff]">
      <span className="sr-only">댓글 </span>[{count.toLocaleString("ko-KR")}]
    </span>
  );
}

type Board = Pick<BoardDef, "key" | "title" | "slug">;

export default function BoardPostList({ posts, board }: { posts: Post[]; board: Board }) {
  const isIssue = board.key === "issue";
  const base = board.key === "it" ? "/it" : "/community/" + board.slug;
  return (
    <ul aria-label={board.title + " 게시글 목록"} className="divide-y divide-[#29364a]">
      {posts.map(post => {
        if (post.isPrivate || board.key === "inquiry" || post.boardKey !== board.key) return null;
        const type = board.key === "it" && post.type === "general" ? "news" : post.type;
        const isLine = isIssue && post.title === issuePostTitle(post.content);
        const title = isLine ? post.content : post.title;
        return (
          <li key={post.id}>
            <Link href={base + "/" + encodeURIComponent(post.id)} prefetch={false}
              className="group grid min-h-12 grid-cols-[minmax(0,1fr)] gap-y-1.5 px-4 py-3 text-sm outline-offset-[-3px] hover:bg-white/[0.035] sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-center sm:gap-x-4 sm:px-5 sm:py-2">
              <div className="min-w-0">
                <div className="flex min-w-0 items-baseline gap-2.5">
                  {!isIssue ? <span className={"shrink-0 rounded px-2 py-0.5 text-xs font-medium " + labelColor(type)}>{labelByType(type)}</span> : null}
                  <span className="line-clamp-2 min-w-0 font-medium leading-6 text-slate-100 [overflow-wrap:anywhere] group-hover:text-[#82bdff] sm:block sm:truncate" title={title}>{title}</span>
                  <ReplyCount count={post.replyCount} />
                </div>
                {isIssue && !isLine ? <p className="truncate text-xs text-slate-400">{post.content}</p> : null}
              </div>
              <div className="flex min-w-0 items-center gap-3 text-xs text-slate-400 sm:justify-between">
                <span className="truncate text-slate-300">{post.authorName || "익명"}</span>
                <time dateTime={post.createdAt} className="shrink-0 tabular-nums">{formatKoreanDate(post.createdAt)}</time>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
