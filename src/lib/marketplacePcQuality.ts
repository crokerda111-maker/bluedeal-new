import data from "../content/products/fullPcPartEvidence.json";
import { PC_PARTS, type PcSlot } from "./dailyPc";
import { fullPcGpuChip, fullPcGpuRasterBenchmark } from "./fullPcTiers";
import { ratePrebuiltPart, type PartRatingEvidence, type RatingConfiguration } from "./prebuiltPartRating";

const factLabels: Record<PcSlot, readonly string[]> = {
  cpu: ["게이밍 등급", "코어·캐시", "이슈·구매 확인"],
  gpu: ["칩 성능급", "제조사 라인업", "냉각·전원", "이슈·구매 확인", "공식 이슈"],
  board: ["전원부", "장시간 부하", "PCIe·레인 공유", "BIOS·이슈"],
  ram: ["A/S", "IC·다이", "메모리 프로필", "이슈·구매 확인"],
  storage: ["낸드 유형", "DRAM", "DRAM·낸드", "낸드 구성 차이", "순차 읽기·쓰기", "내구성·보증", "펌웨어·이슈"],
  psu: ["모듈러", "캐패시터", "소음", "보증·이슈"],
  cooler: ["방열·팬", "장착·간섭", "소음 실측", "보증·이슈"],
  case: ["흡기·팬", "장착 한도", "냉각·소음 실측", "조립·이슈"],
};

export type MarketplacePartProfile = {
  slot: PcSlot;
  names: string[];
  facts: Record<string, readonly [text: string, source: string]>;
  verified?: Record<string, readonly [met: boolean, source: string]>;
  attention?: string;
  gpuCardGrade?: "하급" | "중급" | "상급";
  rating?: PartRatingEvidence;
  psuNoise?: { averageDbA: number; voltage: number; measuredOn: string; source: string };
};
export const marketplacePartProfiles = data.parts as unknown as readonly MarketplacePartProfile[];
const evidence = new Map<PcSlot, Map<string, MarketplacePartProfile>>();
const aliases = new Map<string, MarketplacePartProfile | null>();
function modelKey(slot: PcSlot, name: string) {
  return slot + "/" + name.trim().toLowerCase().replace(/\s*×\s*/g, "×").replace(/\s+/g, " ");
}
for (const profile of marketplacePartProfiles) {
  let models = evidence.get(profile.slot);
  if (!models) { models = new Map(); evidence.set(profile.slot, models); }
  for (const model of profile.names) {
    models.set(model, profile);
    const key = modelKey(profile.slot, model);
    aliases.set(key, aliases.has(key) && aliases.get(key) !== profile ? null : profile);
  }
}

export function assessPartialFullPc(parts: Partial<Record<PcSlot, string>>, partsUrl: string) {
  const names = Object.fromEntries(Object.keys(PC_PARTS).map(key => [key, parts[key as PcSlot] ?? ""])) as Record<PcSlot, string>;
  const assessment = assessMarketplaceFullPc({ parts: names, partsUrl, tested: {},
    integratedOffice: fullPcGpuChip(names.gpu) === "내장그래픽" });
  // Seller tables are not a reviewed configuration, even if every model matches.
  return { ...assessment, score: null, displayScore: null };
}

export function assessMarketplaceFullPc(review: RatingConfiguration) {
  const chip = fullPcGpuChip(review.parts.gpu);
  const raster = review.configurationConflict ? null : fullPcGpuRasterBenchmark(review.parts.gpu);
  const slots = (Object.keys(PC_PARTS) as PcSlot[]).map(slot => {
    const name = review.parts[slot];
    const profile = review.configurationConflict ? undefined
      : evidence.get(slot)?.get(name) ?? aliases.get(modelKey(slot, name)) ?? undefined;
    const rating = ratePrebuiltPart(review, slot, profile);
    const noise = slot === "psu" && !review.configurationConflict ? profile?.psuNoise : undefined;
    const facts = factLabels[slot].map(label => ({ label, evidence: profile?.facts[label] }));
    if (slot === "gpu" && raster) facts.push({ label: "게임 실측", evidence: [
      `같은 GPU·VRAM 조합으로 테스트한 11개 게임의 네이티브 QHD ${raster.qhd}fps, 4K ${raster.uhd}fps(기하평균)입니다. 게임별 높음·울트라 래스터 설정입니다.`,
      raster.source,
    ] });
    return {
      slot, ...rating, attention: profile?.attention, noise,
      gpuGrade: slot === "gpu" && !review.configurationConflict && chip && chip !== "내장그래픽"
        ? { card: profile?.gpuCardGrade, raster } : null,
      facts,
    };
  });
  const scores = slots.flatMap(part => part.points === null ? [] : [part.points]);
  const eligible = review.integratedOffice ? 6 : 7;
  const score = !review.configurationConflict && scores.length === eligible
    ? scores.reduce((sum, value) => sum + value, 0) / eligible : null;
  return { rated: scores.length, eligible, displayScore: score === null ? null : Number(score.toFixed(1)),
    score, slots, checkedOn: data.checkedOn };
}

export function configurationScoreText(quality?: ReturnType<typeof assessMarketplaceFullPc>, conflict?: string) {
  if (conflict) return "평가 보류 · 출고 구성 불일치";
  if (!quality) return "평가 보류 · 부품표 확인 필요";
  const { score, displayScore, rated, eligible } = quality;
  if (score === null || displayScore === null || rated !== eligible) {
    return rated === eligible ? "평가 보류 · 출고 구성 확인 필요" : `평가 보류 · ${rated}/${eligible}종 평가`;
  }
  return `${displayScore.toFixed(1)}/5점 · ${rated}/${eligible}종 평가`;
}
