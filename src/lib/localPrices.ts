import type { MetaPayload, PricesPayload } from "./mockPrices";
import type { PriceCategoryKey } from "./priceCategories";
import meta from "../content/prices/meta.json";
import ram from "../content/prices/ram.json";
import cpu from "../content/prices/cpu.json";
import ssd from "../content/prices/ssd.json";
import motherboard from "../content/prices/motherboard.json";
import gpu from "../content/prices/gpu.json";
import cooler from "../content/prices/cooler.json";
import halfpc from "../content/prices/halfpc.json";
import fullpc from "../content/prices/fullpc.json";
import psu from "../content/prices/psu.json";
import casePrices from "../content/prices/case.json";
import hdd from "../content/prices/hdd.json";
import bundle from "../content/prices/bundle.json";
import { CATALOG_PRODUCTS } from "./catalogData";
import { latestPriceCheck, normalizeOfferSpecifications } from "./priceFreshness";

const LOCAL_PRICES: Record<PriceCategoryKey, unknown> = {
  ram,
  cpu,
  ssd,
  motherboard,
  gpu,
  cooler,
  halfpc,
  fullpc,
  psu,
  case: casePrices,
  hdd,
  bundle,
};

// Only the imported snapshot is shared. Price age is still evaluated per request.
let snapshotMeta: MetaPayload | undefined;
const normalized = new Map<PriceCategoryKey, PricesPayload>();

export function getLocalMeta(): MetaPayload {
  if (snapshotMeta) return { ...snapshotMeta };
  const items = Object.values(LOCAL_PRICES).flatMap(value => (value as PricesPayload).items);
  snapshotMeta = { ...meta, updatedAt: latestPriceCheck(items), note: `판매처 가격 기록 ${items.length}건 · 상품별 실제 확인 시각 기준입니다.` } as MetaPayload;
  return { ...snapshotMeta };
}

export function getLocalPrices(category: PriceCategoryKey): PricesPayload {
  let snapshot = normalized.get(category);
  if (!snapshot) {
    const data = LOCAL_PRICES[category] as PricesPayload;
    const items = normalizeOfferSpecifications(data.items, CATALOG_PRODUCTS);
    snapshot = { ...data, items, updatedAt: latestPriceCheck(items) };
    normalized.set(category, snapshot);
  }
  return { ...snapshot, items: snapshot.items.slice() };
}

