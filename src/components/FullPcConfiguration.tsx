import { PC_PARTS, type PcSlot } from "../lib/dailyPc";
import { separatePcTotal, type FullPcReview } from "../lib/fullPcReview";
import type { assessMarketplaceFullPc } from "../lib/marketplacePcQuality";
import { getPartEditorial } from "../lib/productEditorial";
import { asrockRyzen9000Advisory, getBoardPartExpansion, hasAsrockRyzen9000Advisory } from "../lib/motherboardExpansion";
import { fmtWon, formatPriceTime } from "./PriceOffer";
import MotherboardExpansion from "./MotherboardExpansion";
import PcPartDetailsDrawer from "./PcPartDetailsDrawer";

const sourceStyle = "text-cyan-200 underline underline-offset-4";
const noiseDescription = ["", "팬 소리가 큰 편", "팬 소리가 들리는 편", "보통", "조용한 편", "매우 조용한 편"];

const purchaseChecks: Record<PcSlot, string> = {
  cpu: "CPU를 교체할 계획이면 보드의 지원 목록과 필요한 BIOS 버전을 확인하세요.",
  gpu: "그래픽카드를 교체할 계획이면 장착 길이, 두께, 파워의 보조전원 커넥터를 확인하세요.",
  board: "SSD나 메모리를 더 꽂을 계획이면 기본 부품이 사용하고 남은 슬롯과 슬롯 간 대역폭 공유 조건을 확인하세요.",
  ram: "증설할 때는 빈 슬롯과 메모리의 용량·속도·프로필 호환을 확인하세요.",
  storage: "설치할 게임·작업 파일 용량을 합산하고, SSD를 추가할 수 있는 슬롯이 남는지 확인하세요.",
  psu: "그래픽카드를 바꿀 때는 카드 제조사의 권장 출력과 실제 보조전원 커넥터를 함께 확인하세요.",
  cooler: "쿨러·RAM을 교체할 때는 케이스 높이 한도와 RAM 방열판 간섭을 확인하세요.",
  case: "그래픽카드 길이와 쿨러 높이, 수랭 라디에이터 장착 위치를 주문 전 확인하세요.",
};

export default function FullPcConfiguration({ review, quality }: { review: FullPcReview; quality: ReturnType<typeof assessMarketplaceFullPc> }) {
  const separateTotal = separatePcTotal(review);
  return <div className="space-y-4 text-sm leading-6">
    <div>
      <p className="mt-1 text-white/75">{review.condition} · {review.checkedOn} KST</p>
      <p className="mt-1 text-white/70">{review.integratedOffice ? "사무용 내장그래픽 구성 기준입니다. " : ""}부품별 점수에는 근거가 확인된 항목만 반영합니다. 자세히에서 사양과 근거를 볼 수 있습니다.</p>
      {review.purchaseTerms ? <p className="mt-1 text-white/75">{review.purchaseTerms.os} · {review.purchaseTerms.warranty} <a className={sourceStyle} href={review.purchaseTerms.source} target="_blank" rel="noopener noreferrer">조건 출처<span className="sr-only"> (새 창)</span></a></p> : null}
      {review.configurationConflict ? <p className="mt-2 rounded-lg bg-amber-500/10 p-3 text-amber-100">{review.configurationConflict}</p> : null}
    </div>
    {review.verdict ? <div className="rounded-lg border border-cyan-200/20 bg-cyan-100/5 p-3 text-white/90">
      <span className="font-semibold text-cyan-100">블루딜 총평</span> · {review.verdict}
    </div> : null}
    <section aria-labelledby="fullpc-part-quality-title" className="space-y-2">
      <h3 id="fullpc-part-quality-title" className="font-semibold text-white">부품별 5점 평가</h3>
      <div className="divide-y divide-white/10 rounded-xl border border-white/15 bg-slate-950/25">
        {quality.slots.map(({ slot, points, checked, failed, criteria, facts, attention, gpuGrade, noise }) => {
          const editorial = getPartEditorial(review.parts[slot]);
          const board = slot === "board" && !review.configurationConflict ? getBoardPartExpansion(review.parts.board) : undefined;
          const stateColor = failed.length ? "text-amber-100" : points >= 4 ? "text-cyan-100" : "text-white/70";
          const nand = !review.configurationConflict ? facts.find(item => item.label === "낸드 유형")?.evidence?.[0] : undefined;
          const officialIssue = facts.find(item => item.label === "공식 이슈")?.evidence;
          const relevantIssue = review.configurationConflict ? undefined
            : officialIssue ? { text: officialIssue[0], source: officialIssue[1] } : editorial?.issue;
          const summary = review.configurationConflict ? undefined
            : hasAsrockRyzen9000Advisory(board, review.parts.cpu) ? asrockRyzen9000Advisory.title
            : attention ?? board?.sharing ?? failed[0]?.tradeoff ??
              facts.find(item => item.evidence && (item.label === "게이밍 등급" || item.label === "제조사 라인업"))?.evidence?.[0] ??
              editorial?.caution ?? purchaseChecks[slot];
          return <div key={slot} data-part-quality={slot} className="px-3 py-3 sm:px-4">
            <div className="grid min-w-0 gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto]">
              <span className="min-w-0 break-words">
                <span className="mr-2 font-semibold text-cyan-100">{PC_PARTS[slot]}</span>{" "}{review.parts[slot]}
                {slot === "storage" ? <span className="ml-2 text-xs text-cyan-100">· {nand ?? "TLC·QLC 미확인"}</span> : null}
              </span>
              <span className={`text-xs sm:text-right sm:text-sm ${stateColor}`}>
                <strong className="tabular-nums">{checked > 0 && !review.configurationConflict ? `${points}/5점` : "—"}</strong>
              </span>
            </div>
            {gpuGrade ? <p className="mt-1 text-xs font-medium text-cyan-100" data-gpu-grade>
              {gpuGrade.performance ? `칩 성능 ${gpuGrade.performance} · ` : ""}
              {gpuGrade.card ? `같은 칩 내 제품 등급 ${gpuGrade.card}` : "제품 등급은 세부 모델 확인 필요"}
            </p> : null}
            {gpuGrade?.raster ? <p className="mt-1 text-xs leading-5 text-white/80">
              같은 칩·VRAM의 11개 게임 실측 · QHD {gpuGrade.raster.qhd}fps · 4K {gpuGrade.raster.uhd}fps{" "}
              <a className={sourceStyle} href={gpuGrade.raster.source} target="_blank" rel="noopener noreferrer">측정 조건<span className="sr-only"> (새 창)</span></a>
            </p> : null}
            {summary ? <p className="mt-1 break-words text-sm leading-6 text-white/85" data-part-summary>{summary}</p> : null}
            {noise ? <p data-psu-noise className="mt-1 text-xs leading-5 text-cyan-100">
              파워 소음 {noise.score}/5점 · {noiseDescription[noise.score]} · {noise.averageDbA}dBA ({noise.voltage}V 평균) · {noise.measuredOn} 시험{" "}
              <a className={sourceStyle} href={noise.source} target="_blank" rel="noopener noreferrer">Cybenetics<span className="sr-only"> (새 창)</span></a>
            </p> : null}
            {relevantIssue ? <p className="mt-1 break-words text-xs text-amber-100">{relevantIssue.text} <a className={sourceStyle} href={relevantIssue.source} target="_blank" rel="noopener noreferrer">이슈 출처<span className="sr-only"> (새 창)</span></a></p> : null}
            <div className="mt-1">
              <PcPartDetailsDrawer part={PC_PARTS[slot]} model={review.parts[slot]}>
              <div className="space-y-3">
              {slot !== "cpu" && slot !== "gpu" && review.tested[slot]?.fact ? <p className="break-words text-white/75">{review.tested[slot].fact}</p> : null}
              <dl className="grid gap-2 sm:grid-cols-2">
                {facts.flatMap(({ label, evidence }) => !evidence || label === "공식 이슈" || (board && (label === "PCIe·레인 공유" || (label === "전원부" && board.power))) ? [] : [
                  <div key={label} className="min-w-0 rounded-lg bg-white/5 p-2.5">
                    <dt className="font-medium text-cyan-100">{label}</dt>
                    <dd className="break-words text-white/75">{evidence[0]} <a className={sourceStyle} href={evidence[1]} target="_blank" rel="noopener noreferrer">출처<span className="sr-only"> (새 창)</span></a></dd>
                  </div>
                ])}
              </dl>
              {board ? <MotherboardExpansion profile={board} system cpu={review.parts.cpu} /> : null}
              {noise ? <p className="text-xs leading-5 text-white/75">소음 점수는 파워 단품 평균 기준입니다. 블루딜은 25dBA 미만을 5점으로 두고 5dBA씩 올라갈 때마다 1점씩 낮춥니다.</p> : null}
              <p className="font-medium text-white">사양과 사용상 고려할 점</p>
              <ul className="space-y-1 text-xs leading-5 text-white/80">
                {criteria.filter(({ met }) => met !== null).map(({ label, met, source, tradeoff }) => <li key={label}>
                  <span className={met ? "text-cyan-100" : "text-amber-100"}>{met ? label : tradeoff}</span>
                  {source ? <> <a className={sourceStyle} href={source} target="_blank" rel="noopener noreferrer">근거<span className="sr-only"> (새 창)</span></a></> : null}
                </li>)}
              </ul>
              <p className="text-white/75"><span className="font-medium text-amber-100">구매 전 확인</span> · {editorial?.caution ?? purchaseChecks[slot]}</p>
              </div>
              </PcPartDetailsDrawer>
            </div>
          </div>;
        })}
      </div>
      <p className="text-xs text-white/70">부품 평가 자료 업데이트 {quality.checkedOn} KST</p>
    </section>
    {review.costComparison && separateTotal !== null ? <details className="rounded-xl border border-white/15 p-4 text-white/80">
      <summary className="cursor-pointer font-medium text-cyan-100">개별 구매 확인 기록 {fmtWon(separateTotal)} · 부품 8종, 배송, 조립, 동일 보증·OS 조건</summary>
      <dl className="mt-2 divide-y divide-white/10">
        {Object.entries(review.costComparison.parts).map(([slot, part]) => (
          <div key={slot} className="py-2">
            <dt className="font-medium text-white">{PC_PARTS[slot as PcSlot]} · {part.model}</dt>
            <dd>{fmtWon(part.price)} × {part.quantity} · 배송 {fmtWon(part.shipping)} · {formatPriceTime(part.checkedAt)} · <a className={sourceStyle} href={part.source} target="_blank" rel="noopener noreferrer">판매처 확인</a></dd>
          </div>
        ))}
        <div className="py-2">
          <dt className="font-medium text-white">조립·보증·OS</dt>
          <dd>{fmtWon(review.costComparison.assembly.price)} · 배송 {fmtWon(review.costComparison.assembly.shipping)} · {formatPriceTime(review.costComparison.assembly.checkedAt)} · <a className={sourceStyle} href={review.costComparison.assembly.source} target="_blank" rel="noopener noreferrer">서비스 확인</a></dd>
        </div>
      </dl>
    </details> : null}
    <ul className="list-disc space-y-1 pl-5 text-white/75">
      {review.notes.map(note => <li key={note}>{note}</li>)}
    </ul>
    <div className="flex flex-wrap gap-x-4">
      <a className={sourceStyle} href={review.sellerUrl} target="_blank" rel="noopener noreferrer">판매 페이지 <span className="sr-only">(새 창)</span></a>
      <a className={sourceStyle} href={review.partsUrl} target="_blank" rel="noopener noreferrer">판매처 부품표 <span className="sr-only">(새 창)</span></a>
      {review.gpuSource ? <a className={sourceStyle} href={review.gpuSource} target="_blank" rel="noopener noreferrer">GPU 권장 전원 <span className="sr-only">(새 창)</span></a> : null}
    </div>
  </div>;
}
