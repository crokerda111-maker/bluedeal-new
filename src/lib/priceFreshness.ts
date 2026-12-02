import type { CatalogProduct } from "./productCatalog";
import type { PriceItem } from "./mockPrices";

export function latestPriceCheck(items: readonly PriceItem[]): string {
  return items.reduce((latest, item) => {
    const time = Date.parse(item.checkedAt ?? "");
    return Number.isFinite(time) && time > (Date.parse(latest) || 0) ? item.checkedAt! : latest;
  }, "");
}

export function normalizeOfferSpecifications(items: readonly PriceItem[], products: readonly CatalogProduct[]): PriceItem[] {
  const owners = new Map(products.flatMap(product => product.listings.map(listing => [listing.id, product] as const)));
  return items.map(item => {
    const product = owners.get(item.id);
    if (product?.category !== "ssd") return item;
    const dram = [...new Set((product.facts ?? []).filter(fact => fact.key === "dram" &&
      /^manufacturer-(specifications|datasheet)$/.test(fact.source.kind) && fact.source.observedAt).map(fact => fact.value))];
    if (dram.length !== 1 || !["present", "absent"].includes(dram[0])) return item;
    return { ...item, ssdDram: dram[0] as "present" | "absent" };
  });
}

export function priceFreshness(items: readonly PriceItem[], now: number) {
  const valid = items.filter(item => Number.isFinite(Date.parse(item.checkedAt ?? "")) && Date.parse(item.checkedAt!) <= now);
  return { total: items.length, within24Hours: valid.filter(item => now - Date.parse(item.checkedAt!) <= 86_400_000).length,
    olderThan7Days: valid.filter(item => now - Date.parse(item.checkedAt!) > 7 * 86_400_000).length,
    latest: latestPriceCheck(valid) };
}
