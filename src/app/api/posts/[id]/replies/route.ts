import type { NextRequest } from "next/server";
import { hasAdminAccess } from "../../../../../lib/adminAuth";
import { readWriter, replyWriterGuard, WRITER_SESSION } from "../../../../../lib/memberWrite";
import { postJson } from "../../../../../lib/postAccess";
import { changeReply, readReplies, validateReply, type ReplyAction } from "../../../../../lib/replies";
import { readJsonObject, RequestInputError } from "../../../../../lib/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

async function handle(req: NextRequest, context: Context) {
  try {
    const { id } = await context.params;
    if (id === "write" || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
      throw new RequestInputError(400, "INVALID_POST", "게시글 주소를 확인해 주세요.");
    }
    const query = req.nextUrl.searchParams;
    const page = query.get("page") ?? "1";
    if (!/^[1-9]\d{0,6}$/.test(page) || query.getAll("page").length > 1 ||
        [...query.keys()].some(key => req.method !== "GET" || key !== "page")) {
      throw new RequestInputError(400, "INVALID_PAGE", "댓글 페이지를 확인해 주세요.");
    }
    let action: ReplyAction | undefined;
    if (req.method !== "GET") {
      const body = await readJsonObject(req, 4096);
      if (Object.keys(body).length !== 1) throw new RequestInputError(400, "INVALID_REPLY", "댓글 요청을 확인해 주세요.");
      if (req.method === "POST") action = { create: validateReply(body.content) };
      else if (req.method === "DELETE" && typeof body.replyId === "string") action = { remove: body.replyId };
      else throw new RequestInputError(400, "INVALID_REPLY", "댓글 요청을 확인해 주세요.");
    }

    const guest = { identity: null, status: { state: "login" } } as const;
    const writer = req.cookies.has(WRITER_SESSION) ? await readWriter(req) : guest;
    const member = replyWriterGuard(writer);
    const admin = req.method !== "POST" && await hasAdminAccess(req, member ? writer : guest);
    if (!action) return postJson(await readReplies(id, Number(page), { member, admin }));
    if (!admin && writer.status.state === "suspended") {
      throw new RequestInputError(403, "WRITER_SUSPENDED", "글쓰기 제재 기간입니다.");
    }
    await changeReply(id, action, { member, admin });
    return postJson({ ok: true }, { status: req.method === "POST" ? 201 : 200 });
  } catch (error) {
    if (error instanceof RequestInputError) {
      return postJson({ error: error.message, errorCode: error.code }, { status: error.status });
    }
    return postJson({ error: "댓글을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 503 });
  }
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
