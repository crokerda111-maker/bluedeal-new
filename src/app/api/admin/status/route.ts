import { NextRequest } from "next/server";
import { hasAdminAccess } from "../../../../lib/adminAuth";
import { postJson } from "../../../../lib/postAccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return postJson({ admin: await hasAdminAccess(req) });
}
