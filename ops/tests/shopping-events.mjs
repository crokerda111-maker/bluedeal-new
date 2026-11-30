import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({ resolve(specifier, context, next) {
  if (["./dailyPc", "./gmarketBlackFriday"].includes(specifier)) return next(`${specifier}.ts`, context);
  return next(specifier, context);
} });

const { SHOPPING_EVENTS, shoppingEventDates, shoppingEventStatus } = await import("../../src/lib/shoppingEvents.ts");
const event = id => SHOPPING_EVENTS.find(entry => entry.id === id);
const status = (entry, instant) => shoppingEventStatus(entry, Date.parse(instant));

test("한국시간 자정에 블랙프라이데이를 종료하고 월첫세일을 시작한다", () => {
  const blackFriday = event("gmarket-black-friday");
  const firstSale = event("gmarket-december-first-sale");
  assert.equal(status(blackFriday, "2026-11-30T14:59:59Z"), "진행");
  assert.equal(status(firstSale, "2026-11-30T14:59:59Z"), "예정");
  assert.equal(status(blackFriday, "2026-11-30T15:00:00Z"), "종료");
  assert.equal(status(firstSale, "2026-11-30T15:00:00Z"), "진행");
  assert.equal(status(firstSale, "2026-12-04T14:59:59Z"), "진행");
  assert.equal(status(firstSale, "2026-12-04T15:00:00Z"), "종료");
});

test("타임딜과 라이브는 공식 편성 시각까지 예정으로 표시한다", () => {
  const timeDeal = event("11st-december-msi-time-deal");
  const live = event("gmarket-december-perflab-live");
  assert.equal(shoppingEventDates(timeDeal), "12월 1일 15:00");
  assert.equal(shoppingEventDates(live), "12월 1일 20:00");
  assert.equal(status(timeDeal, "2026-12-01T05:59:59Z"), "예정");
  assert.equal(status(timeDeal, "2026-12-01T06:00:00Z"), "편성 시각 경과");
  assert.equal(status(live, "2026-12-01T10:59:59Z"), "예정");
  assert.equal(status(live, "2026-12-01T11:00:00Z"), "편성 시각 경과");
  assert.equal(status(live, "2026-12-01T15:00:00Z"), "종료");
});

test("공식 종료 시각이 있으면 당일에도 그 시각부터 종료로 표시한다", () => {
  const live = { ...event("gmarket-december-perflab-live"), endsAt: "2026-12-01T21:00:00+09:00" };
  assert.equal(shoppingEventDates(live), "12월 1일 20:00~21:00");
  assert.equal(status(live, "2026-12-01T11:59:59Z"), "진행");
  assert.equal(status(live, "2026-12-01T12:00:00Z"), "종료");
});
