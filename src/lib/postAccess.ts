import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { hasAdminAccess } from "./adminAuth";
import { limitAuthenticationAttempt } from "./authAttempts";
import { publicHotdealSourceName } from "./hotdeal";
import { KvNotConfiguredError } from "./kvRest";
import { getOnlinePostById, verifyOnlinePostPassword } from "./onlinePosts";
import { getPostLinkInfo } from "./postLinkInfo";
import type { Post } from "./postTypes";

export function postJson(data: unknown, init?: ResponseInit) {
  const response = NextResponse.json(data, init);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export function publicPost(post: Post): Post {
  const { passwordHash, ...visible } = post;
  const deal = visible.hotdeal;
  if (!deal?.sourceReview) return visible;

  const { publishedAt, basis } = deal.sourceReview;
  const extra = { ...visible.extra };
  delete extra.notesSource;
  return {
    ...visible,
    extra,
    hotdeal: {
      ...deal,
      sourceReview: { name: publicHotdealSourceName(deal.sourceReview), publishedAt, basis },
    },
  };
}

export async function readAuthorizedPost(req: NextRequest, id: string, password?: string) {
  if (!id) return postJson({ error: "Missing id" }, { status: 400 });
  try {
    const post = await getOnlinePostById(id);
    if (!post) return postJson({ error: "Not found" }, { status: 404 });
    const admin = await hasAdminAccess(req);
    if (post.isPrivate && !admin) {
      if (password === undefined) return postJson({ errorCode: "POST_LOCKED", error: "비공개 글입니다. 비밀번호를 입력하세요." }, { status: 401 });
      const limited = await limitAuthenticationAttempt(req, "private-unlock");
      if (limited) return postJson({ errorCode: limited.errorCode, error: limited.error }, {
        status: limited.status, headers: limited.retryAfter ? { "Retry-After": String(limited.retryAfter) } : undefined,
      });
      if (!await verifyOnlinePostPassword(post, password)) return postJson({ errorCode: "PASSWORD_INVALID", error: "비밀번호가 맞지 않습니다." }, { status: 403 });
    }
    const { passwordHash, ...visible } = post;
    return postJson({ post: { ...(admin ? visible : publicPost(post)), linkInfo: await getPostLinkInfo(post) } });
  } catch (error: unknown) {
    if (error instanceof KvNotConfiguredError) return postJson({ errorCode: error.code, error: "온라인 저장소(KV) 연결이 아직 설정되지 않았습니다." }, { status: 503 });
    return postJson({ error: "게시글을 불러오지 못했습니다." }, { status: 500 });
  }
}
