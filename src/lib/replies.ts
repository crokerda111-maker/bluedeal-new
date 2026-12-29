import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { ALL_BOARDS } from "./boardConfig";
import { kvCommand, KvRequestError } from "./kvRest";
import { validWriterNickname, type replyWriterGuard } from "./memberWrite";
import { replyKeys } from "./replyKeys";
import { RequestInputError } from "./requestGuard";

const pageSize = 15;
const allowedBoards = JSON.stringify(Object.fromEntries(
  ALL_BOARDS.filter(board => board.key !== "inquiry").map(board => [board.key, true]),
));
const replyId = /^[0-9a-f]{32}$/;
type Guard = ReturnType<typeof replyWriterGuard>;
type Viewer = { member: Guard; admin: boolean };
type StoredReply = { id: string; alias: string; author: string; content: string; createdAt: string };
export type ReplyPage = {
  replies: (Omit<StoredReply, "alias"> & { canDelete: boolean })[];
  total: number;
  page: number;
  pages: number;
};

export function validateReply(input: unknown) {
  const content = typeof input === "string" ? input.replace(/\r\n?/g, "\n").trim() : "";
  if (!/[^\s\p{Cf}]/u.test(content) || content.length > 500 || content.split("\n").length > 16 ||
      /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(content.replaceAll("\n", ""))) {
    throw new RequestInputError(400, "INVALID_REPLY", "댓글은 500자, 16줄 이내의 일반 텍스트로 작성해 주세요.");
  }
  return content;
}

// Both reads and writes verify the current stored post inside Redis. A stale
// page, concurrent visibility change or post deletion cannot open a thread.
const PUBLIC_POST = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 'post' end
local post = cjson.decode(raw)
local boards = cjson.decode(ARGV[2])
if post.id ~= ARGV[1] or post.isPrivate or post.passwordHash or not boards[post.boardKey] then
  return 'post'
end
`;

const PAGE = PUBLIC_POST + `
local count = redis.call('ZCARD', KEYS[2])
local size = tonumber(ARGV[4])
local page = math.min(tonumber(ARGV[3]), math.max(1, math.ceil(count / size)))
local first = (page - 1) * size
local ids = redis.call('ZREVRANGE', KEYS[2], first, first + size - 1)
if #ids == 0 then return {count, page} end
return {count, page, unpack(redis.call('HMGET', KEYS[3], unpack(ids)))}
`;

function threadKeys(id: string) {
  return ["bd:post:" + id, ...replyKeys(id)];
}

function missingPost(): never {
  throw new RequestInputError(404, "POST_NOT_FOUND", "댓글을 볼 수 있는 공개 게시글이 없습니다.");
}

export async function readReplies(id: string, requested: number, viewer: Viewer): Promise<ReplyPage> {
  const keys = threadKeys(id);
  const result = await kvCommand<unknown>("EVAL", PAGE, keys.length, ...keys, id, allowedBoards, requested, pageSize);
  if (result === "post") missingPost();
  if (!Array.isArray(result)) throw new KvRequestError();
  const [total, page, ...rows] = result;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (!Number.isSafeInteger(total) || total < 0 || page !== Math.min(requested, pages) ||
      rows.length !== Math.min(pageSize, total - (page - 1) * pageSize)) throw new KvRequestError();
  const replies = rows.map(raw => {
    if (typeof raw !== "string") throw new KvRequestError();
    const row = JSON.parse(raw) as StoredReply;
    if (typeof row.id !== "string" || !replyId.test(row.id) || typeof row.alias !== "string" ||
        !/^[0-9a-f]{64}$/.test(row.alias) || !validWriterNickname(row.author) ||
        typeof row.content !== "string" || typeof row.createdAt !== "string" ||
        !Number.isFinite(Date.parse(row.createdAt))) throw new KvRequestError();
    return {
      id: row.id, author: row.author, content: row.content, createdAt: new Date(row.createdAt).toISOString(),
      canDelete: viewer.admin || viewer.member?.alias === row.alias,
    };
  });
  return { total, page, pages, replies };
}

// KEYS[1..4] identify the thread. KEYS[5..10] and ARGV[6..10] come from
// replyWriterGuard. Only a password-authenticated administrator may delete
// without a member session. Account-based administrators must still be active.
const CHANGE = PUBLIC_POST + `
local action, id, role = ARGV[3], ARGV[4], ARGV[5]
local account, issued, alias, nickname = ARGV[6], tonumber(ARGV[7]), ARGV[8], ARGV[9]
if role ~= 'password' then
  local session = redis.call('GET', KEYS[5])
  local revoked = redis.call('GET', KEYS[6])
  local profile = redis.call('GET', KEYS[7])
  if not session or not profile or (revoked and tonumber(revoked) >= issued) then return 'login' end
  local current = cjson.decode(session)
  local saved = cjson.decode(profile)
  if current.id ~= account or current.issuedAt ~= issued or saved.alias ~= alias or saved.nickname ~= nickname
    or redis.call('GET', KEYS[8]) ~= account or redis.call('HGET', KEYS[10], ARGV[10]) ~= account then
    return 'login'
  end
  if redis.call('EXISTS', KEYS[9]) == 1 then return 'suspended' end
end
if action == 'delete' then
  local old = redis.call('HGET', KEYS[3], id)
  if not old then return 'missing' end
  if role == 'member' and cjson.decode(old).alias ~= alias then return 'forbidden' end
  redis.call('ZREM', KEYS[2], id)
  redis.call('HDEL', KEYS[3], id)
elseif action == 'create' and role == 'member' then
  if redis.call('EXISTS', KEYS[11]) == 1 then return 'slow' end
  if redis.call('EXISTS', KEYS[12]) == 1 then return 'duplicate' end
  if tonumber(redis.call('GET', KEYS[13]) or '0') >= 60 then return 'limit' end
  if redis.call('INCR', KEYS[13]) == 1 then redis.call('EXPIRE', KEYS[13], 3600) end
  redis.call('SET', KEYS[11], '1', 'EX', 10)
  redis.call('SET', KEYS[12], '1', 'EX', 120)
  redis.call('ZADD', KEYS[2], ARGV[11], id)
  redis.call('HSET', KEYS[3], id, ARGV[12])
else return 'forbidden' end
local total = redis.call('ZCARD', KEYS[2])
if total == 0 then redis.call('DEL', KEYS[4]) else redis.call('SET', KEYS[4], total) end
return 'ok'
`;

export type ReplyAction = { create: string } | { remove: string };

export async function changeReply(id: string, action: ReplyAction, viewer: Viewer) {
  const { member, admin } = viewer;
  const keys = threadKeys(id);
  const args: (string | number)[] = [id, allowedBoards];
  if ("create" in action) {
    if (!member) throw new RequestInputError(401, "WRITER_REQUIRED", "로그인 후 닉네임을 등록해 주세요.");
    const now = Date.now();
    const item: StoredReply = {
      id: randomBytes(16).toString("hex"), alias: member.alias, author: member.nickname,
      content: action.create, createdAt: new Date(now).toISOString(),
    };
    const fingerprint = createHash("sha256").update(item.content.normalize("NFKC").toLowerCase().replace(/[\s\p{Cf}]/gu, "")).digest("hex");
    const limit = "bd:replies:limit:" + member.args[0];
    keys.push(...member.keys, limit + ":last", limit + ":duplicate:" + fingerprint, limit + ":hour");
    args.push("create", item.id, "member", ...member.args, now, JSON.stringify(item));
  } else {
    if (!replyId.test(action.remove)) throw new RequestInputError(400, "INVALID_REPLY", "삭제할 댓글을 확인해 주세요.");
    if (!member && !admin) throw new RequestInputError(401, "WRITER_REQUIRED", "로그인 후 다시 시도해 주세요.");
    if (member) keys.push(...member.keys);
    args.push("delete", action.remove, !member ? "password" : admin ? "admin" : "member", ...(member?.args ?? []));
  }
  const result = await kvCommand<unknown>("EVAL", CHANGE, keys.length, ...keys, ...args);
  switch (result) {
    case "ok": return;
    case "post": missingPost();
    case "login": throw new RequestInputError(401, "WRITER_REQUIRED", "로그인 상태를 확인해 주세요.");
    case "suspended": throw new RequestInputError(403, "WRITER_SUSPENDED", "글쓰기 제재 기간입니다.");
    case "missing": throw new RequestInputError(404, "REPLY_NOT_FOUND", "이미 삭제된 댓글입니다.");
    case "forbidden": throw new RequestInputError(403, "FORBIDDEN", "본인의 댓글만 삭제할 수 있습니다.");
    case "slow": throw new RequestInputError(429, "REPLY_DELAY", "댓글은 10초 간격으로 등록할 수 있습니다.");
    case "duplicate": throw new RequestInputError(429, "REPLY_DUPLICATE", "같은 내용의 댓글은 2분 후에 등록할 수 있습니다.");
    case "limit": throw new RequestInputError(429, "REPLY_LIMIT", "시간당 댓글 60개를 등록했습니다. 잠시 후 다시 시도해 주세요.");
    default: throw new KvRequestError();
  }
}
