import type { PriceItem } from "./mockPrices";

// Only real observation times count. Rendering/building a page never refreshes evidence.
export function productVerificationStatus(offers: readonly PriceItem[], now: number) {
  const validTime = (value?: string) => {
    const time = Date.parse(value ?? "");
    return Number.isFinite(time) && time <= now ? time : null;
  };
  const fresh = (value?: string) => {
    const time = validTime(value);
    return time !== null && now - time <= 86_400_000;
  };
  const latest = (values: (string | undefined)[]) => values.filter((value): value is string =>
    value !== undefined && validTime(value) !== null).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
  const priced = offers.filter(offer => Number.isSafeInteger(offer.price) && offer.price > 0 && validTime(offer.checkedAt) !== null);
  const active = priced.filter(offer => offer.availability !== "out-of-stock");
  const freshPrices = active.filter(offer => fresh(offer.checkedAt)).length;
  const stock = offers.filter(offer => ["in-stock", "out-of-stock"].includes(offer.availability ?? "") && fresh(offer.availabilityCheckedAt));
  const inStock = stock.filter(offer => offer.availability === "in-stock").length;
  const outOfStock = stock.length - inStock;
  return {
    price: !priced.length ? "확인된 가격 기록 없음" : !active.length ? "품절 판매처의 이전 가격 기록" : freshPrices
      ? `24시간 이내 가격 확인 ${freshPrices}/${offers.length}곳` : "가격 재확인 필요",
    priceCheckedAt: latest(priced.map(offer => offer.checkedAt)),
    stock: stock.length ? `24시간 이내 판매 가능 ${inStock}곳 · 품절 ${outOfStock}곳${offers.length > stock.length ? ` · 재확인 필요 ${offers.length - stock.length}곳` : ""}` : "재고 재확인 필요",
    stockCheckedAt: latest(offers.filter(offer => ["in-stock", "out-of-stock"].includes(offer.availability ?? "")).map(offer => offer.availabilityCheckedAt)),
  };
}
