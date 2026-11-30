import { isPcToday, PC_PARTS, PC_SCORE_RULES, type PcObservation, type PcSlot } from "./dailyPc";
import type { PriceBenefitFields } from "./priceBenefits";

const checks = {
  board: ["메모리 슬롯 4개 이상", "NVMe M.2 3개 이상", "2.5GbE 이상 유선랜"],
  ram: ["총 32GB 이상", "메모리 모듈 2개 이상", "DDR5-6000 이상 제품 표기"],
  storage: ["SSD 1TB 이상", "PCIe 4.0 이상 NVMe"],
  psu: ["GPU 제조사 기준 권장 출력 충족", "ATX 3.0 이상", "80 PLUS Gold 또는 Cybenetics ETA Gold 이상"],
  cooler: ["CPU 소켓 지원", "듀얼 타워 공랭 또는 240mm 이상 수랭"],
  case: ["기본 팬 3개 이상", "전면 메시 흡기"],
} as const;

type RatedSlot = keyof typeof checks;
const integratedOfficeChecks: Record<RatedSlot, readonly string[]> = {
  board: ["메모리 슬롯 2개 이상", "NVMe M.2 1개 이상", "1GbE 이상 유선랜"],
  ram: ["총 16GB 이상", "메모리 모듈 2개 이상", "DDR4-3200 또는 DDR5 제품 표기"],
  storage: ["SSD 500GB 이상", "PCIe 3.0 이상 NVMe"],
  psu: ["사무용 내장그래픽 기준 정격 300W 이상", "80 PLUS 기본 등급 이상"],
  cooler: ["CPU 소켓 지원", "CPU 제조사 기본 쿨러 또는 상위 부품"],
  case: ["기본 팬 1개 이상", "전면 메시 흡기"],
};

type ComponentCheck = { results: (boolean | null)[]; fact: string; url: string };
type CostEvidence = { price: number; shipping: number; checkedAt: string; source: string };
type SeparatePart = CostEvidence & { model: string; quantity: number; benefits?: PriceBenefitFields; orderBenefits?: PriceBenefitFields };
type SeparateAssembly = CostEvidence & { os: string; warranty: string };

export type FullPcReview = {
  productId: string;
  condition: string;
  checkedOn: string;
  sellerUrl: string;
  partsUrl: string;
  gpuSource?: string;
  integratedOffice?: boolean;
  parts: Record<PcSlot, string>;
  quantities?: Partial<Record<PcSlot, number>>;
  tested: Record<RatedSlot, ComponentCheck>;
  notes: string[];
  purchaseTerms?: { os: string; warranty: string; source: string };
  costComparison?: { parts: Record<PcSlot, SeparatePart>; assembly: SeparateAssembly };
  componentPrices?: Partial<Record<PcSlot, SeparatePart>>;
  comparisonStatus?: string;
  verdict?: string;
  notForSale?: boolean;
  configurationConflict?: string;
  priceOption?: string;
  configuration?: string;
  detailDigest?: string;
};

export function separatePcTotal(
  review: FullPcReview,
  now?: number,
  currentPartTotal?: (slot: PcSlot, part: SeparatePart) => number | undefined,
) {
  const comparison = review.costComparison;
  const terms = review.purchaseTerms;
  if (!comparison?.assembly || !comparison.parts || !terms?.os.trim() || !terms.warranty.trim() ||
      comparison.assembly.os !== terms.os || comparison.assembly.warranty !== terms.warranty) return null;

  function valid(evidence: CostEvidence, checkToday: boolean) {
    return /^https:\/\/[^\s/]+(?:\/|$)/.test(evidence.source) && Number.isFinite(Date.parse(evidence.checkedAt)) &&
      (!checkToday || now === undefined || isPcToday(evidence.checkedAt, now)) && Number.isSafeInteger(evidence.price) &&
      evidence.price >= 0 && Number.isSafeInteger(evidence.shipping) && evidence.shipping >= 0;
  }

  if (!valid(comparison.assembly, true) || comparison.assembly.price === 0) return null;
  let total = comparison.assembly.price + comparison.assembly.shipping;
  for (const slot of Object.keys(PC_PARTS) as PcSlot[]) {
    const part = comparison.parts[slot];
    if (!part || !part.model.trim() || part.model !== review.parts[slot] ||
        part.quantity !== (review.quantities?.[slot] ?? 1) || !Number.isSafeInteger(part.quantity) ||
        part.quantity < 1 || !valid(part, !currentPartTotal) || part.price === 0) return null;
    const amount = currentPartTotal ? currentPartTotal(slot, part) : part.price * part.quantity + part.shipping;
    if (amount === undefined || !Number.isSafeInteger(amount) || amount <= 0) return null;
    total += amount;
  }
  return Number.isSafeInteger(total) ? total : null;
}

export function scoreFullPcParts(review: FullPcReview) {
  const rules = review.integratedOffice ? integratedOfficeChecks : checks;
  let points = 0;
  let unknownPoints = 0;
  const slots = (Object.keys(rules) as RatedSlot[]).map(slot => {
    const reviewSlot = review.tested[slot];
    const weight = PC_SCORE_RULES[slot].weight;
    const perCheck = weight / rules[slot].length;
    const criteria = rules[slot].map((label, index) => ({ label, met: reviewSlot?.results[index] ?? null }));
    const earned = criteria.filter(item => item.met === true).length * perCheck;
    const pending = criteria.filter(item => item.met === null).length * perCheck;
    points += earned;
    unknownPoints += pending;
    return { slot, criteria, weight, earned, pending, fact: reviewSlot?.fact, url: reviewSlot?.url };
  });
  const confirmed = Math.round(points);
  return { score: unknownPoints === 0 ? confirmed : null, range: [confirmed, Math.round(points + unknownPoints)] as const, slots };
}

export function matchFullPcObservation(row: PcObservation, reviews: readonly FullPcReview[]) {
  if (row.kind !== "fullpc" || row.state !== "observed" || !row.configuration || !row.detailDigest) return undefined;
  return reviews.find(review => review.productId === row.productId && review.configuration === row.configuration && review.detailDigest === row.detailDigest);
}
