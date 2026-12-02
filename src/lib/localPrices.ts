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

export function getLocalMeta(): MetaPayload {
  const items = Object.values(LOCAL_PRICES).flatMap(value => (value as PricesPayload).items);
  return { ...meta, updatedAt: latestPriceCheck(items), note: `판매처 가격 기록 ${items.length}건 · 상품별 실제 확인 시각 기준입니다.` } as MetaPayload;
}

export function getLocalPrices(category: PriceCategoryKey): PricesPayload {
  const data = LOCAL_PRICES[category] as PricesPayload;
  const items = normalizeOfferSpecifications(data.items, CATALOG_PRODUCTS);
  return { ...data, items, updatedAt: latestPriceCheck(items) };
}

