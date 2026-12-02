import type { PriceItem } from "./mockPrices";

export type PriceObservation = { offerId: string; checkedAt: string; price: number; shippingFee?: number | null };
const day = (time: number) => new Date(time + 9 * 3_600_000).toISOString().slice(0, 10);

export function observedPriceHistory(item: PriceItem, observations: readonly PriceObservation[], now: number) {
  const rows = observations.filter(row => row.offerId === item.id && Number.isSafeInteger(row.price) && row.price > 0 &&
    Number.isFinite(Date.parse(row.checkedAt)) && Date.parse(row.checkedAt) <= now);
  const currentAt = Date.parse(item.checkedAt ?? "");
  const fresh = Number.isFinite(currentAt) && currentAt <= now && now - currentAt <= 86_400_000;
  const low = (days: number) => {
    const window = rows.filter(row => now - Date.parse(row.checkedAt) < days * 86_400_000);
    return fresh && new Set(window.map(row => day(Date.parse(row.checkedAt)))).size >= days
      ? Math.min(...window.map(row => row.price)) : null;
  };
  const yesterday = rows.filter(row => currentAt - Date.parse(row.checkedAt) >= 23 * 3_600_000 && currentAt - Date.parse(row.checkedAt) <= 25 * 3_600_000)
    .sort((a, b) => Date.parse(b.checkedAt) - Date.parse(a.checkedAt))[0];
  return { low7d: low(7), low30d: low(30), change24hPct: fresh && yesterday ? (item.price - yesterday.price) / yesterday.price * 100 : null };
}
