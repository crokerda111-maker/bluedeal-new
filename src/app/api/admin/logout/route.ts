import { NextRequest } from "next/server";
import { clearAdminCookie } from "../../../../lib/adminAuth";
import { endWriterSession, writerCookie, WRITER_LOGIN } from "../../../../lib/memberWrite";
import { postJson } from "../../../../lib/postAccess";
import { assertSameOrigin, RequestInputError } from "../../../../lib/requestGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try { assertSameOrigin(req); }
  catch (error) {
    if (error instanceof RequestInputError) return postJson({ errorCode: error.code, error: error.message }, { status: error.status });
    return postJson({ error: "요청을 처리하지 못했습니다." }, { status: 400 });
  }
  const res = postJson({ ok: true });
  clearAdminCookie(res);
  writerCookie(res, WRITER_LOGIN, "", 0);
  try {
    await endWriterSession(req, res);
  } catch {
    return postJson({ error: "로그아웃을 완료하지 못했습니다. 다시 시도해 주세요." }, { status: 503 });
  }
  return res;
}
