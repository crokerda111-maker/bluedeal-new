import data from "../content/products/fullPcPartEvidence.json";
import { PC_PARTS, type PcSlot } from "./dailyPc";
import type { FullPcReview } from "./fullPcReview";
import { fullPcGpuChip, fullPcGpuRasterBenchmark, fullPcTier } from "./fullPcTiers";

export const marketplacePartChecks = {
  cpu: ["게임용 CPU 코어 6개 이상 (인텔은 P코어)", "게임용 CPU 코어 8개 이상 (인텔은 P코어)", "독립 게임 실측 상위권", "화면 출력용 내장 그래픽", "판매 옵션의 CPU 단품 보증 확인"],
  gpu: ["정확한 제조사·카드 모델 명시", "VRAM 12GB 이상", "11개 게임 네이티브 4K 래스터 실측 60fps 이상", "기본 파워가 카드 제조사 권장 출력 충족", "동일 카드의 부하 소음 35dBA 이하 실측"],
  board: ["메모리 슬롯 4개 이상", "NVMe M.2 3개 이상", "2.5GbE 이상 유선랜", "그래픽 슬롯 대역폭 희생 없이 NVMe 2개 이상 사용", "장시간 CPU 부하에서 전원부 온도 85°C 이하 실측"],
  ram: ["총 32GB 이상", "메모리 모듈 2개 이상", "DDR5-6000 이상·CL36 이하", "출고 메모리 IC와 다이 리비전 고정·확인", "제조사 보증 5년 이상 또는 제한적 평생 보증"],
  storage: ["SSD 1TB 이상", "TLC 낸드 확인", "전용 DRAM 탑재", "같은 용량에서 순차 읽기 5,000MB/s 이상", "보증 5년 이상·1TB당 600TBW 이상"],
  psu: ["GPU 제조사 기준 권장 출력 충족", "ATX 3.0 이상", "80 PLUS Gold 또는 Cybenetics ETA Gold 이상", "풀모듈러 케이블", "동일 모델 부하 소음 35dBA 이하 실측 또는 Cybenetics LAMBDA A- 이상"],
  cooler: ["CPU 소켓 지원", "듀얼 타워 공랭 또는 240mm 이상 수랭", "제조사 보증 3년 이상", "정규화된 실측에서 해당 CPU 부하의 온도·소음 기준 충족", "완본체 기본 RAM·케이스와 장착 여유 확인"],
  case: ["기본 팬 3개 이상", "메시 등 막힘이 적은 흡기 구조", "그래픽카드 장착 길이 360mm 이상", "공랭 쿨러 높이 165mm 이상 지원", "동일 팬 구성으로 냉각·소음 실측 확인"],
} as const satisfies Record<PcSlot, readonly string[]>;

const officeChecks: Partial<Record<PcSlot, readonly string[]>> = {
  board: ["메모리 슬롯 2개 이상", "NVMe M.2 1개 이상", "1GbE 이상 유선랜", marketplacePartChecks.board[3], marketplacePartChecks.board[4]],
  ram: ["총 16GB 이상", "메모리 모듈 2개 이상", "DDR4-3200 또는 DDR5 제품 표기", marketplacePartChecks.ram[3], marketplacePartChecks.ram[4]],
  storage: ["SSD 500GB 이상", ...marketplacePartChecks.storage.slice(1)],
  psu: ["사무용 내장그래픽 기준 정격 300W 이상", marketplacePartChecks.psu[1], "80 PLUS 기본 등급 이상", ...marketplacePartChecks.psu.slice(3)],
  cooler: ["CPU 소켓 지원", "CPU 제조사 기본 쿨러 또는 상위 부품", ...marketplacePartChecks.cooler.slice(2)],
  case: ["기본 팬 1개 이상", ...marketplacePartChecks.case.slice(1)],
};

const partTradeoffs: Record<PcSlot, readonly string[]> = {
  cpu: [
    "게임에 방송이나 편집을 함께 돌리면 CPU 여유가 줄어들 수 있습니다.",
    "게임과 CPU 렌더링·인코딩을 동시에 하면 코어 여유가 적습니다.",
    "CPU에 민감한 게임에서 높은 프레임을 유지하기는 상대적으로 어렵습니다.",
    "화면을 출력하려면 외장 그래픽카드가 필요합니다.",
    "CPU만 고장 났을 때 제조사 단품 보증을 받기 어렵습니다.",
  ],
  gpu: [
    "출고 카드가 달라질 수 있어 소음, 장착 크기, 국내 A/S를 미리 판단하기 어렵습니다.",
    "고해상도나 고화질 텍스처에서 VRAM이 부족할 수 있습니다.",
    "4K에서 프레임을 확보하려면 게임에 따라 그래픽 옵션을 낮춰야 할 수 있습니다.",
    "기본 파워 출력이 카드 제조사 권장값보다 낮아 파워 교체 비용을 고려해야 합니다.",
    "같은 카드 실측에서 부하 소음이 커 조용한 PC가 필요하면 주의하세요.",
  ],
  board: [
    "메모리 슬롯이 적어 증설할 때 기존 램을 빼야 할 수 있습니다.",
    "M.2 슬롯이 적어 SSD를 여러 개 쓰려면 기존 SSD 교체나 추가 카드가 필요할 수 있습니다.",
    "고속 NAS로 큰 파일을 옮길 때 유선랜 속도가 제한될 수 있습니다.",
    "SSD 장착 위치에 따라 그래픽카드 슬롯 대역폭이 줄어들 수 있습니다.",
    "CPU 부하가 오래 이어지면 전원부 온도가 올라 케이스 내부 통풍이 중요합니다.",
  ],
  ram: [
    "게임과 방송·편집을 함께 켜면 램이 부족할 수 있습니다.",
    "램 한 장 구성은 두 채널을 쓰는 구성보다 메모리 대역폭 여유가 적습니다.",
    "메모리에 민감한 게임에서는 빠른 메모리 구성보다 프레임 여유가 적을 수 있습니다.",
    "출고 메모리 다이가 달라지면 같은 오버클럭 설정이 동작하지 않을 수 있습니다.",
    "장기간 쓸 때 제조사 단품 보증을 받을 수 있는 기간이 짧습니다.",
  ],
  storage: [
    "대형 게임이나 작업 파일을 여러 개 보관하면 공간이 빨리 찰 수 있습니다.",
    "대용량 파일을 계속 쓰면 캐시가 찬 뒤 속도가 떨어질 수 있습니다.",
    "전용 DRAM이 없어 많은 파일을 동시에 처리하거나 쓰기 작업을 계속할 때 성능이 달라질 수 있습니다.",
    "큰 파일을 자주 옮긴다면 더 빠른 SSD와 차이가 날 수 있습니다.",
    "쓰기 작업이 많은 용도라면 내구성 한도와 실사용 보증기간을 확인하세요.",
  ],
  psu: [
    "그래픽카드를 계속 쓰려면 권장 출력에 맞는 파워로 바꾸는 비용을 고려하세요.",
    "고출력 그래픽카드로 바꿀 때 보조전원 규격과 케이블을 함께 확인해야 합니다.",
    "전력 효율을 중시한다면 한 단계 높은 인증 제품과 실제 효율을 비교하세요.",
    "사용하지 않는 케이블까지 남아 좁은 케이스에서 선정리가 번거로울 수 있습니다.",
    "부하가 지속되면 파워 팬 소음이 커 조용한 환경에 불리할 수 있습니다.",
  ],
  cooler: [
    "현재 CPU 소켓과 맞지 않아 호환되는 쿨러나 장착 키트가 필요합니다.",
    "렌더링처럼 CPU를 오래 쓰면 온도와 팬 소음의 여유가 줄어들 수 있습니다.",
    "쿨러 고장 시 적용받는 단품 보증기간이 짧습니다.",
    "오래 부하가 걸리는 작업을 하면 실측에서 확인된 온도와 소음을 함께 보세요.",
    "램 방열판이나 케이스와 간섭하면 부품 교체나 장착 위치 조정이 필요합니다.",
  ],
  case: [
    "기본 팬이 적어 발열이 큰 부품을 쓰면 팬을 더 다는 비용이 들 수 있습니다.",
    "흡기구가 좁으면 발열이 큰 부품에서 팬 속도와 소음이 올라갈 수 있습니다.",
    "긴 그래픽카드로 업그레이드하려면 케이스 장착 길이를 먼저 확인하세요.",
    "높은 타워형 CPU 쿨러는 측면 패널과 간섭할 수 있습니다.",
    "기본 팬 구성의 냉각과 소음이 아쉬울 수 있어 실측 조건을 함께 보세요.",
  ],
};

const gpuPerformanceGrades = {
  entry: "하급", balanced: "중급", high: "상급", office: null, unknown: null,
} as const;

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
  psuNoise?: { averageDbA: number; voltage: number; measuredOn: string; source: string };
};
export const marketplacePartProfiles = data.parts as unknown as readonly MarketplacePartProfile[];
const evidence = new Map<PcSlot, Map<string, MarketplacePartProfile>>();
for (const profile of marketplacePartProfiles) {
  let models = evidence.get(profile.slot);
  if (!models) { models = new Map(); evidence.set(profile.slot, models); }
  for (const model of profile.names) models.set(model, profile);
}

function previouslyVerified(review: FullPcReview, slot: PcSlot, index: number) {
  if (slot === "cpu") return null;
  if (slot === "gpu") {
    const met = review.tested.psu?.results[0];
    return index === 3 && !review.integratedOffice && typeof met === "boolean"
      ? { met, source: review.gpuSource ?? review.tested.psu.url } : null;
  }
  const recorded = review.tested[slot];
  if (!recorded?.url) return null;
  const positions = review.integratedOffice
    ? { board: [0, 1, 2], ram: [0, 1, 2], storage: [0], psu: [0, -1, 1], cooler: [0, 1], case: [0] }
    : { board: [0, 1, 2], ram: [0, 1, 2], storage: [0], psu: [0, 1, 2], cooler: [0, 1], case: [0] };
  const met = recorded.results[positions[slot][index]];
  if (typeof met !== "boolean" || (slot === "ram" && index === 2 && met && !review.integratedOffice)) return null;
  return { met, source: recorded.url };
}

export function assessMarketplaceFullPc(review: FullPcReview) {
  const chip = fullPcGpuChip(review.parts.gpu);
  const raster = review.configurationConflict ? null : fullPcGpuRasterBenchmark(review.parts.gpu);
  const slots = (Object.keys(PC_PARTS) as PcSlot[]).map(slot => {
    const profile = evidence.get(slot)?.get(review.parts[slot]);
    const labels = (review.integratedOffice && officeChecks[slot]) || marketplacePartChecks[slot];
    const criteria = labels.map((label, index) => {
      const verified = label === marketplacePartChecks[slot][index] ? profile?.verified?.[index] : undefined;
      const partEvidence = slot === "gpu" && index === 2 && raster ? { met: raster.uhd >= 60, source: raster.source }
        : verified ? { met: verified[0], source: verified[1] } : previouslyVerified(review, slot, index);
      return { label, met: partEvidence?.met ?? null, source: partEvidence?.source, tradeoff: partTradeoffs[slot][index] };
    });
    const points = criteria.filter(item => item.met === true).length;
    const checked = criteria.filter(item => item.met !== null).length;
    const failed = criteria.filter(item => item.met === false);
    const noise = slot === "psu" && !review.configurationConflict ? profile?.psuNoise : undefined;
    const noiseScore = noise ? Math.max(1, 5 - Math.floor(Math.max(0, noise.averageDbA - 20) / 5)) : null;
    const facts = factLabels[slot].map(label => ({ label, evidence: profile?.facts[label] }));
    if (slot === "gpu" && raster) facts.push({ label: "게임 실측", evidence: [
      `같은 GPU·VRAM 조합으로 테스트한 11개 게임의 네이티브 QHD ${raster.qhd}fps, 4K ${raster.uhd}fps(기하평균)입니다. 게임별 높음·울트라 래스터 설정입니다.`,
      raster.source,
    ] });
    return {
      slot, points, checked, failed, criteria, attention: profile?.attention,
      noise: noise && noiseScore ? { ...noise, score: noiseScore } : undefined,
      gpuGrade: slot === "gpu" && !review.configurationConflict && chip && chip !== "내장그래픽"
        ? { performance: gpuPerformanceGrades[fullPcTier(chip)], card: profile?.gpuCardGrade, raster } : null,
      facts,
    };
  });
  const confirmed = slots.reduce((total, slot) => total + slot.points, 0);
  const checked = slots.reduce((total, slot) => total + slot.checked, 0);
  const displayScore = checked > 0 && !review.configurationConflict ? confirmed : null;
  return { confirmed, checked, displayScore, score: checked === 40 && !review.configurationConflict ? confirmed : null, slots, checkedOn: data.checkedOn };
}
