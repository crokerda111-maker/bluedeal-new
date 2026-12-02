import type { PcSlot } from "./dailyPc";
import type { FullPcReview } from "./fullPcReview";
import type { MarketplacePartProfile } from "./marketplacePcQuality";
import { asrockRyzen9000Advisory, getBoardPartExpansion, hasAsrockRyzen9000Advisory } from "./motherboardExpansion";

type Sourced<T> = readonly [value: T, url: string];
export type RamDieEstimate = {
  chip: "SK하이닉스 계열" | "SK하이닉스 A다이";
  evidence: string;
  source: string;
};
export type RatingConfiguration = Pick<FullPcReview, "parts" | "partsUrl" | "integratedOffice" | "configurationConflict"> & {
  tested: Partial<FullPcReview["tested"]>;
};
export type PartRatingEvidence = {
  rearUsb40?: Sourced<true>;
  ramDie?: Sourced<"hynix-single-sided" | "micron" | "samsung">;
  ramDieEstimate?: RamDieEstimate;
  warranty?: Sourced<"lifetime" | number>;
  nand?: Sourced<"QLC" | "TLC">;
  efficiency?: Sourced<"Standard" | "Bronze" | "Silver" | "Gold" | "Platinum" | "Titanium">;
  capacitor?: Sourced<"105°C" | "105°C·1차와 2차 부품 확인">;
  service?: Sourced<string>;
  noiseGrade?: Sourced<"A-" | "A" | "A+" | "A++">;
  gpuIssues?: { id: string; text: string; source: string; applies: "model" | "batch-unconfirmed" }[];
};

export const boardReferences = [
  ["ASUS TUF GAMING B850M-PLUS II", "https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b850m-plus-ii/techspec/"],
  ["MSI MAG B850M MORTAR MAX WIFI", "https://www.msi.com/Motherboard/MAG-B850M-MORTAR-MAX-WIFI/Specification"],
] as const;

export const partRatingRules = {
  cpu: "모델과 사양만 안내합니다. 부품 평균에서도 제외합니다.",
  gpu: "같은 GPU의 제조사 라인업 기준 상급 5점, 중급 4점, 하급 2.5점. 해당 모델에 적용되는 결함이나 동일 모델 실측에서 드러난 문제마다 0.5점 감점합니다. 같은 원인은 한 번만 반영합니다.",
  board: "기본 3.5점에 메모리 슬롯 4개 이상 +0.3, M.2 3개 이상 +0.3, 2.5GbE 이상 +0.1. B850M 터프 II와 박격포 맥스는 4.2점 기준입니다. 후면 USB 40Gbps는 +0.3, 해당 CPU 조합의 제조사 안정성 주의 사항은 −0.5입니다.",
  ram: "확인된 SK하이닉스 IC 단면 4.5점, 마이크론 IC 3.8점, 삼성 IC 3점입니다. 정품 모듈이거나 모델·용량·속도·CL이 일치하는 제품 자료에서 SK하이닉스 칩이 유력하면 추정 기본점 3.2점을 줍니다. A다이 표기는 같은 사양의 실측 근거가 있을 때만 붙입니다. 제한적 평생 보증 +0.3, 5년 이상 ±0, 3~5년 미만 −0.2, 3년 미만 −0.4입니다. 출고 칩을 좁힐 근거가 부족하면 보증기간을 별도로 표시하고 2점을 적용합니다.",
  storage: "TLC 4점, QLC 3.2점. 전용 DRAM +0.5, 보증 5년 이상이면서 1TB당 600TBW 이상이면 +0.3입니다. HMB는 시스템 메모리를 사용합니다.",
  psu: "기본 3점. 105°C 캐패시터 +0.2(1·2차 구성까지 확인 +0.3), 단품 보증 5~6년 +0.2·7~9년 +0.3·10년 이상 +0.4, 국내 브랜드·유통사 접수처 +0.2. 효율 가점은 Standard 0, Bronze +0.2, Silver +0.3, Gold +0.5, Platinum +0.6, Titanium +0.7입니다. 동일 모델 평균 소음 25dBA 미만 +0.4, 30 미만 +0.3, 35 미만 +0.1, 35~40 미만 ±0, 40 이상 −0.3입니다. 실측 대신 LAMBDA 등급을 쓰면 A− +0.3, A 이상 +0.4이며 이중 가산하지 않습니다.",
  cooler: "기본 3.5점. 듀얼타워 또는 240mm 이상 수랭 +0.6, 보증 3년 이상 +0.3, 같은 CPU 부하에서 냉각·소음 실측 기준 충족 +0.5입니다.",
  case: "기본 3.4점. 기본 팬 3개 이상 +0.4, 통풍형 흡기 +0.4, 기본 팬 구성의 양호한 냉각·소음 실측 +0.5입니다.",
} satisfies Record<PcSlot, string>;

type Line = { label: string; amount: number; source: string };
export function ratePrebuiltPart(review: RatingConfiguration, slot: PcSlot, profile: MarketplacePartProfile | undefined) {
  const basis: Line[] = [];
  const adjustments: Line[] = [];
  let reason = "";
  const specs = profile?.rating;
  const ramDieEstimate = slot === "ram" && !review.configurationConflict && !specs?.ramDie ? specs?.ramDieEstimate : undefined;
  const source = review.partsUrl;
  const add = (label: string, amount: number, url: string) => adjustments.push({ label, amount, source: url });
  const base = (label: string, amount: number, url: string) => basis.push({ label, amount, source: url });
  const bonus = (index: number, label: string, amount: number) => {
    // Office checklists have lower thresholds. Only identical retail criteria may earn these bonuses.
    const recorded = profile?.verified?.[index];
    if (recorded) {
      if (recorded[0]) add(label, amount, recorded[1]);
      return;
    }
    const tested = slot !== "cpu" && slot !== "gpu" ? review.tested[slot] : undefined;
    const sameThreshold = (slot === "board" && index < 3 || slot === "case" && index === 0 || slot === "cooler" && index === 1) && !review.integratedOffice
      || slot === "case" && index === 1;
    if (sameThreshold && tested?.results[index] === true) add(label, amount, tested.url);
  };
  if (slot === "cpu" || (slot === "gpu" && review.integratedOffice)) return { points: null, reason: "평가 제외", lines: [] as Line[] };
  if (review.configurationConflict) reason = "판매처 출고 구성 불일치";
  else if (slot === "gpu") {
    const grade = profile?.gpuCardGrade;
    if (grade) base(`제조사 라인업 · ${grade}기`, { 상급: 5, 중급: 4, 하급: 2.5 }[grade], profile.facts["제조사 라인업"]?.[1] ?? source);
    else reason = "제조사 제품 등급 확인 필요";
    const counted = new Set<string>();
    for (const issue of specs?.gpuIssues ?? []) {
      if (issue.applies !== "model" || counted.has(issue.id)) continue;
      counted.add(issue.id);
      add(issue.text, -0.5, issue.source);
    }
  } else if (slot === "ram") {
    const die = specs?.ramDie;
    if (die) {
      const [label, amount] = { "hynix-single-sided": ["SK하이닉스 IC · 단면", 4.5], micron: ["마이크론 IC", 3.8], samsung: ["삼성 IC", 3] }[die[0]] as [string, number];
      base(label, amount, die[1]);
    } else if (ramDieEstimate) {
      base(`${ramDieEstimate.chip} 추정`, 3.2, ramDieEstimate.source);
    } else reason = "출고 IC 또는 단면 여부 미확인";
    const warranty = specs?.warranty;
    if ((die || ramDieEstimate) && warranty) {
      const [term, url] = warranty;
      if (term === "lifetime") add("제한적 평생 보증", 0.3, url);
      else add(`단품 보증 ${term}년`, term < 3 ? -0.4 : term < 5 ? -0.2 : 0, url);
    }
  } else if (slot === "storage") {
    const nand = specs?.nand ?? (profile?.verified?.[1]?.[0] ? ["TLC", profile.verified[1][1]] as const : undefined);
    if (nand) base(`${nand[0]} 낸드`, nand[0] === "TLC" ? 4 : 3.2, nand[1]);
    else reason = "출고 낸드 종류 확인 필요";
    bonus(2, "전용 DRAM", 0.5);
    bonus(4, "5년 이상 보증 · 1TB당 600TBW 이상", 0.3);
  } else if (!profile && !review.tested[slot]?.results.some(met => met !== null)) reason = "세부 모델·사양 확인 필요";
  else if (slot === "board") {
    base("기본 구성", 3.5, source);
    bonus(0, "메모리 슬롯 4개 이상", 0.3);
    bonus(1, "M.2 슬롯 3개 이상", 0.3);
    bonus(2, "2.5GbE 이상 유선랜", 0.1);
    if (specs?.rearUsb40) add("후면 USB 40Gbps", 0.3, specs.rearUsb40[1]);
    if (hasAsrockRyzen9000Advisory(getBoardPartExpansion(review.parts.board), review.parts.cpu))
      add("해당 Ryzen 9000 조합의 안정성 공지", -0.5, asrockRyzen9000Advisory.sources[0].url);
  } else if (slot === "psu") {
    base("기본 구성", 3, source);
    const eff = specs?.efficiency;
    if (eff) add(`효율 인증 ${eff[0]}`, { Standard: 0, Bronze: 0.2, Silver: 0.3, Gold: 0.5, Platinum: 0.6, Titanium: 0.7 }[eff[0]], eff[1]);
    else bonus(2, "효율 인증 Gold 이상", 0.5);
    if (specs?.capacitor) add(specs.capacitor[0], specs.capacitor[0] === "105°C" ? 0.2 : 0.3, specs.capacitor[1]);
    const warranty = specs?.warranty;
    if (warranty && typeof warranty[0] === "number") add(`단품 보증 ${warranty[0]}년`, warranty[0] >= 10 ? 0.4 : warranty[0] >= 7 ? 0.3 : warranty[0] >= 5 ? 0.2 : 0, warranty[1]);
    if (specs?.service) add(`국내 A/S · ${specs.service[0]}`, 0.2, specs.service[1]);
    const noise = profile?.psuNoise;
    if (noise) add(`시험 평균 ${noise.averageDbA}dBA`, noise.averageDbA < 25 ? 0.4 : noise.averageDbA < 30 ? 0.3 : noise.averageDbA < 35 ? 0.1 : noise.averageDbA >= 40 ? -0.3 : 0, noise.source);
    else if (specs?.noiseGrade) add(`LAMBDA ${specs.noiseGrade[0]}`, specs.noiseGrade[0] === "A-" ? 0.3 : 0.4, specs.noiseGrade[1]);
  } else if (slot === "cooler") {
    base("기본 냉각 구성", 3.5, source);
    bonus(1, "듀얼타워 또는 240mm 이상 수랭", 0.6);
    bonus(2, "3년 이상 보증", 0.3);
    bonus(3, "동일 부하 냉각·소음 실측 충족", 0.5);
  } else if (slot === "case") {
    base("기본 구성", 3.4, source);
    bonus(0, "기본 팬 3개 이상", 0.4);
    bonus(1, "통풍형 흡기", 0.4);
    bonus(4, "기본 팬 냉각·소음 실측 충족", 0.5);
  }
  if (!basis.length) return { points: 2, reason, lines: [{ label: reason, amount: 2, source }] };
  const lines = [...basis, ...adjustments];
  const total = Math.round(lines.reduce((sum, line) => sum + line.amount, 0) * 10) / 10;
  return { points: Math.min(5, Math.max(2, total)), reason, lines, ramDieEstimate };
}
