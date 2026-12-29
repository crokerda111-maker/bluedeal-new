import "server-only";
import { kstDay } from "./dailyPc";

import { ALL_BOARDS, boardKeyToPath, POST_TYPE_LABEL } from "./boardConfig";
import { HOTDEAL_CATEGORIES, hotdealCategory, hotdealPrice, isFeaturedHotdeal, publicHotdealSourceName } from "./hotdeal";
import { dealPhoto } from "./hotdealImages";
import { listOnlinePostsByBoard } from "./onlinePosts";
import { formatKoreanDate } from "./postStorage";
import type { BoardKey, Post, PostType } from "./postTypes";

export type HomePost = {
  href: string;
  title: string;
  author: string;
  date: string;
  createdAt: string;
  board: string;
  boardKey: Exclude<BoardKey, "inquiry">;
  type: PostType;
  typeLabel: string;
  replyCount?: number;
};

export type HomeDeal = {
  href: string;
  title: string;
  category?: string;
  store: string;
  date: string;
  excerpt: string;
  price: string;
  priceSource?: string;
  createdAt: string;
  checkedAt: string;
  validUntil: string;
  image: string | null;
  clicks: number;
  status: "active" | "expired" | "recheck";
};

export type HomeFeedData = {
  deals: HomeDeal[] | null;
  recentDeals: HomeDeal[];
  posts: HomePost[];
  failedCount: number;
};

const boards = ALL_BOARDS.filter(board => board.key !== "inquiry");
const cleanText = (value: unknown, limit: number) => typeof value === "string"
  ? value.slice(0, 1200).replace(/(?:https?:\/\/|www\.|\/go\/)\S+|(?:^|\s)\S+@\S+/gi, "").replace(/\s+/g, " ").trim().slice(0, limit)
  : "";

function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

function describeDeal(post: Post, href: string, title: string, now: number): HomeDeal | null {
  const deal = post.hotdeal;
  if (!deal || !Number.isSafeInteger(deal.price) || deal.price <= 0 ||
      !Number.isSafeInteger(deal.shipping) || deal.shipping < 0 || !Number.isSafeInteger(deal.price + deal.shipping) ||
      typeof deal.checkedAt !== "string" || typeof deal.validUntil !== "string" ||
      (deal.sourceReview && typeof deal.sourceReview.publishedAt !== "string")) return null;
  const checked = Date.parse(deal.checkedAt);
  const until = Date.parse(deal.validUntil);
  // Preserve the original qualification rules even for historical listings.
  if (!(checked <= now && checked < until && until <= checked + 86_400_000) || !isFeaturedHotdeal(deal, checked)) return null;
  const status = now >= until ? "expired" : isFeaturedHotdeal(deal, now) ? "active" : "recheck";
  const category = hotdealCategory(typeof post.extra?.category === "string" ? post.extra.category : undefined);
  const clicks = post.hotdealClicks ?? 0;
  return {
    href, title, status,
    category: HOTDEAL_CATEGORIES.find(item => item.value === category)?.label,
    store: cleanText(post.extra?.store, 40) || "판매처 미표시",
    createdAt: new Date(post.createdAt).toISOString(),
    checkedAt: new Date(checked).toISOString(),
    validUntil: new Date(until).toISOString(),
    date: formatKoreanDate(deal.checkedAt),
    excerpt: [cleanText(deal.option, 100), cleanText(deal.conditions, 100)].filter(Boolean).join(" · ").slice(0, 140),
    price: hotdealPrice(post),
    priceSource: publicHotdealSourceName(deal.sourceReview),
    image: deal.image !== undefined && typeof deal.image !== "string" ? null : dealPhoto(post),
    clicks: status === "active" && Number.isSafeInteger(clicks) && clicks > 0 ? clicks : 0,
  };
}

export async function loadHomeFeed(query = ""): Promise<HomeFeedData> {
  const terms = query.slice(0, 100).normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  // A shared deadline bounds all rounds, including optional click counts.
  const batchSignal = AbortSignal.timeout(2500);
  const lists = await Promise.allSettled(boards.map(board =>
    listOnlinePostsByBoard(board.key, board.key === "hotdeal" ? 48 : 12, { batchSignal })));
  const now = Date.now();
  const posts: HomePost[] = [];
  const deals: HomeDeal[] = [];
  const recentDeals: HomeDeal[] = [];
  let dealsReady = false;
  let failedCount = 0;

  lists.forEach((list, index) => {
    if (list.status === "rejected") {
      failedCount++;
      return;
    }
    const board = boards[index];
    if (board.key === "inquiry") return;
    if (board.key === "hotdeal") dealsReady = true;
    for (const post of list.value) {
      if (post.isPrivate || post.passwordHash || post.boardKey !== board.key || post.id === "write" ||
          !/^[a-zA-Z0-9_-]{1,128}$/.test(post.id) || typeof post.createdAt !== "string" || !Number.isFinite(Date.parse(post.createdAt))) continue;
      const title = cleanText(post.title, 200);
      if (!title) continue;
      const href = boardKeyToPath(board.key) + "/" + post.id;
      const deal = board.key === "hotdeal" ? describeDeal(post, href, title, now) : null;
      if (board.key === "hotdeal" && !deal) continue;
      const type = typeof post.type === "string" && Object.hasOwn(POST_TYPE_LABEL, post.type) ? post.type : "general";
      const author = cleanText(post.authorName, 20) || "익명";
      const typeLabel = POST_TYPE_LABEL[type];
      if (terms.length) {
        const search = normalize([title, author, board.title, typeLabel, deal?.category, deal?.store, deal?.excerpt].join("|"));
        if (!terms.every(term => search.includes(term))) continue;
      }
      if (deal && deal.status !== "active") {
        recentDeals.push(deal);
        continue;
      }
      if (deal) deals.push(deal);
      posts.push({ href, title, author, date: formatKoreanDate(post.createdAt), createdAt: new Date(post.createdAt).toISOString(),
        board: board.title, boardKey: board.key, type, typeLabel, replyCount: post.replyCount });
    }
  });

  const byChecked = (a: HomeDeal, b: HomeDeal) => Date.parse(b.checkedAt) - Date.parse(a.checkedAt);
  posts.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return {
    deals: dealsReady ? deals.sort(byChecked).slice(0, 12) : null,
    recentDeals: recentDeals.sort(byChecked).slice(0, 12),
    posts, failedCount,
  };
}

export async function homeView(query = "") {
  const initialData = await loadHomeFeed(query);
  return { initialData, today: kstDay(Date.now()) };
}
