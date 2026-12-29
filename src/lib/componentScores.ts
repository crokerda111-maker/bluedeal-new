import type { CatalogProduct } from "./productCatalog";
import type { PriceItem } from "./mockPrices";
import type { assessComponentQuality } from "./componentQuality";
import { cpuModel } from "./pcModelNames";
import { fullPcGpuChip, fullPcGpuRasterBenchmark } from "./fullPcTiers";

export const profiles = { daily: "일반 사용", gaming: "게임", tuning: "확장·튜닝" };
export type Profile = keyof typeof profiles;
type Quality = NonNullable<ReturnType<typeof assessComponentQuality>>;
type Weights = readonly [number, number, number, number, number];

// In the same order as getCriteria. Scores measure fit to the stated checklist,
// never frame rate, popularity, commission, or a probability of compatibility.
const weights: Record<string, Record<Profile, Weights>> = {
  cpu:         { daily: [2,2,3,1,2], gaming: [2,1,0,6,1], tuning: [2,3,0,3,2] },
  gpu:         { daily: [1,2,3,2,2], gaming: [2,5,1,1,1], tuning: [2,3,1,3,1] },
  motherboard: { daily: [0,3,2,2,3], gaming: [0,2,1,3,4], tuning: [0,2,1,3,4] },
  ram:         { daily: [4,2,1,0,3], gaming: [3,2,3,1,1], tuning: [1,1,3,4,1] },
  ssd:         { daily: [3,2,1,1,3], gaming: [4,1,1,3,1], tuning: [1,2,2,3,2] },
  hdd:         { daily: [3,3,1,1,2], gaming: [3,2,3,1,1], tuning: [2,3,2,1,2] },
  psu:         { daily: [1,2,1,3,3], gaming: [3,2,1,2,2], tuning: [3,1,2,2,2] },
  case:        { daily: [2,2,1,1,4], gaming: [1,2,3,1,3], tuning: [0,2,2,2,4] },
  cooler:      { daily: [2,1,2,2,3], gaming: [1,1,2,2,4], tuning: [1,1,1,2,5] },
};
export function fitScore(product: CatalogProduct, quality: Quality | undefined, profile: Profile) {
  if (!quality?.exact || !Object.hasOwn(weights, product.category)) return null;
  const points = weights[product.category][profile];
  if (quality.criteria.length !== points.length || points.reduce((a,b) => a+b, 0) !== 10) return null;
  const rows = quality.criteria.map((item, index) => ({ ...item, weight: points[index] }));
  const min = rows.reduce((n, row) => n + (row.met === true ? row.weight : 0), 0);
  const missing = rows.reduce((n, row) => n + (row.met === null ? row.weight : 0), 0);
  return { rows, min, max: min + missing, known: 10 - missing, score: missing ? null : min };
}

// A single published 1080p comparison, normalized to the 9850X3D. Do not
// substitute a model variant, a productivity index or a different test suite.
const cpuIndex: Record<string, number> = {
  "Ryzen 9850X3D": 100, "Ryzen 9800X3D": 97, "Ryzen 9950X3D": 95.7, "Ryzen 7800X3D": 85.6,
  "Ryzen 9600X": 72.6, "Core Ultra 270K PLUS": 77.5, "Core Ultra 250K PLUS": 73.3,
  "Intel 14700K": 76.4, "Intel 14600K": 72.8,
};
export type Resolution = "qhd" | "uhd";
export function gpuTest(label: string, resolution: Resolution) {
  const test = fullPcGpuRasterBenchmark(label);
  const reference = fullPcGpuRasterBenchmark("RTX 5090 32GB");
  if (!test || !reference) return null;
  return { ratio: test[resolution] / reference[resolution], value: test[resolution] + " fps",
    scenario: (resolution === "qhd" ? "QHD" : "4K") + " 래스터 · RTX 5090 기준", source: test.source };
}

export function gameTest(product: CatalogProduct, resolution: Resolution) {
  if (product.kind === "product-family" || product.kind === "listed-wattage-option") return null;
  if (product.category === "cpu") {
    const model = cpuModel(product.name);
    if (!model || !Object.hasOwn(cpuIndex, model)) return null;
    return { ratio: cpuIndex[model] / 100, value: cpuIndex[model] + "%", scenario: "FHD 게임 · 9850X3D 기준",
      source: "https://www.tomshardware.com/reviews/cpu-hierarchy,4312.html" };
  }
  if (product.category !== "gpu") return null;
  const facts = (key: string) => product.facts?.filter(f => f.key === key).map(f => f.value) ?? [];
  const chips = new Set(facts("chip").map(v => fullPcGpuChip(v)));
  const capacities = new Set(facts("capacity").map(v => v.trim().match(/^(\d{1,2})(?:\s*GB(?:\s+GDDR\dX?)?)?$/i)?.[1]));
  const chip = [...chips][0], capacity = [...capacities][0];
  if (!chip || chips.size !== 1 || !capacity || capacities.size !== 1 || fullPcGpuChip(product.name) !== chip) return null;
  const named = [...product.name.matchAll(/\b(\d{1,2})\s*GB?\b/ig)];
  if (named.some(match => match[1] !== capacity)) return null;
  return gpuTest(chip + " " + capacity + "GB", resolution);
}

export function currentTotal(offers: readonly PriceItem[], now: number) {
  const fresh = (iso?: string) => {
    const age = now - Date.parse(iso ?? "");
    return age >= 0 && age <= 86_400_000;
  };
  return offers.flatMap(item => {
    if (item.condition === "refurbished" || item.availability !== "in-stock" ||
        !fresh(item.availabilityCheckedAt) || !fresh(item.checkedAt) ||
        !Number.isSafeInteger(item.price) || item.price <= 0 || item.shippingFee == null ||
        !Number.isSafeInteger(item.shippingFee) || item.shippingFee < 0 || !Number.isSafeInteger(item.price + item.shippingFee)) return [];
    return [{ total: item.price + item.shippingFee, checkedAt: item.checkedAt! }];
  }).sort((a, b) => a.total - b.total)[0] ?? null;
}

export function pricePerformance(ratio: number, total: number) {
  return Number.isFinite(ratio) && ratio > 0 && Number.isSafeInteger(total) && total > 0
    ? (ratio * 10 * 100_000) / total : null;
}
