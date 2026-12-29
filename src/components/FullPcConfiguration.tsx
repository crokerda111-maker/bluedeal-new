import Link from "next/link";
import { PC_PARTS, type PcSlot } from "../lib/dailyPc";
import { separatePcTotal, type FullPcReview } from "../lib/fullPcReview";
import type { assessMarketplaceFullPc } from "../lib/marketplacePcQuality";
import { boardReferences, partRatingRules } from "../lib/prebuiltPartRating";
import { getPartEditorial } from "../lib/productEditorial";
import { asrockRyzen9000Advisory, getBoardPartExpansion, hasAsrockRyzen9000Advisory } from "../lib/motherboardExpansion";
import { fmtWon, formatPriceTime } from "./PriceOffer";
import MotherboardExpansion from "./MotherboardExpansion";
import PcPartDetailsDrawer from "./PcPartDetailsDrawer";
import RamDieEstimateNote from "./RamDieEstimateNote";

const sourceStyle = "text-cyan-200 underline underline-offset-4";
export default function FullPcConfiguration({ review, quality }: { review: FullPcReview; quality: ReturnType<typeof assessMarketplaceFullPc> }) {
  const separateTotal = separatePcTotal(review);
  return <div className="space-y-4 text-sm leading-6">
    <div>
      <p className="mt-1 text-white/75">{review.condition} · {review.checkedOn} KST</p>
      <p className="mt-1 text-white/70">{review.integratedOffice ? "사무용 내장그래픽 구성 기준입니다. " : ""}CPU와 내장 그래픽은 사양만 안내합니다. 나머지 부품은 출고 사양을 확인한 경우에만 2~5점으로 평가합니다. 하나라도 평가가 보류되면 구성 평균과 종합 순위를 표시하지 않습니다.</p>
      {review.purchaseTerms ? <p className="mt-1 text-white/75">{review.purchaseTerms.os} · {review.purchaseTerms.warranty} <a className={sourceStyle} href={review.purchaseTerms.source} target="_blank" rel="noopener noreferrer">조건 출처<span className="sr-only"> (새 창)</span></a></p> : null}
      {review.configurationConflict ? <p className="mt-2 rounded-lg bg-amber-500/10 p-3 text-amber-100">{review.configurationConflict}</p> : null}
    </div>
    {review.verdict ? <div className="rounded-lg border border-cyan-200/20 bg-cyan-100/5 p-3 text-white/90">
      <span className="font-semibold text-cyan-100">블루딜 총평</span> · {review.verdict}
    </div> : null}
    <section aria-labelledby="fullpc-part-quality-title" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="fullpc-part-quality-title" className="font-semibold text-white">완본체 구성 평가</h3>
        <Link href="/scores" prefetch={false} className="text-xs text-blue-300 hover:underline">단품 점수 비교</Link>
      </div>
      <details className="text-sm text-white/80">
        <summary className="cursor-pointer py-2 font-medium text-cyan-200">부품별 점수표와 가감점 기준</summary>
        <table className="mt-2 w-full text-left text-xs leading-6">
          <caption className="sr-only">블루딜 완본체 편집 기준</caption>
          <thead><tr><th scope="col">부품</th><th scope="col">기본점과 가감점</th></tr></thead>
          <tbody>{(Object.keys(partRatingRules) as PcSlot[]).map(slot =>
            <tr key={slot} className="border-t border-white/10 align-top">
              <th scope="row" className="w-20 py-2 pr-2">{PC_PARTS[slot]}</th>
              <td className="py-2">{partRatingRules[slot]}{slot === "board" && <div className="flex flex-wrap gap-x-3">{boardReferences.map(([name, url]) =>
                <a className={sourceStyle} key={url} href={url} target="_blank" rel="noopener noreferrer">{name} 사양</a>)}</div>}</td>
            </tr>)}</tbody>
        </table>
        <p className="mt-2">확인된 항목만 가감하고 소수 첫째 자리로 표시합니다. CPU와 내장 그래픽은 평균에서 제외하며, 평가 대상 부품은 모두 같은 비중으로 반영합니다.</p>
      </details>
      <div className="divide-y divide-white/10 rounded-xl border border-white/15 bg-slate-950/25">
        {quality.slots.map(({ slot, points, reason, lines, facts, attention, gpuGrade, noise, ramDieEstimate }) => {
          const editorial = getPartEditorial(review.parts[slot]);
          const board = slot === "board" && !review.configurationConflict ? getBoardPartExpansion(review.parts.board) : undefined;
          const stateColor = points !== null && points >= 4 ? "text-cyan-100" : "text-white/75";
          const nand = !review.configurationConflict ? facts.find(item => item.label === "낸드 유형")?.evidence?.[0] : undefined;
          const officialIssue = facts.find(item => item.label === "공식 이슈")?.evidence;
          const relevantIssue = review.configurationConflict ? undefined
            : officialIssue ? { text: officialIssue[0], source: officialIssue[1] } : editorial?.issue;
          const summary = review.configurationConflict ? undefined
            : hasAsrockRyzen9000Advisory(board, review.parts.cpu) ? asrockRyzen9000Advisory.title
            : slot === "board" ? board?.sharing ?? attention ?? review.tested.board?.fact
            : slot === "gpu" ? facts.find(item => item.label === "제조사 라인업")?.evidence?.[0] ?? "출고 그래픽카드의 세부 모델을 확인하세요."
            : slot === "cpu" ? facts.find(item => item.label === "코어·캐시")?.evidence?.[0] ?? editorial?.advantage ?? "CPU는 모델과 사양만 안내합니다."
            : slot === "ram" ? attention ?? review.tested.ram?.fact
            : slot === "storage" ? facts.find(item => item.label === "DRAM")?.evidence?.[0] ?? nand ?? review.tested.storage?.fact
            : slot === "psu" ? facts.find(item => item.label === "캐패시터")?.evidence?.[0] ?? "캐패시터 온도 등급과 1·2차측 구성은 세부 모델 자료가 필요합니다."
            : facts.find(item => item.label === (slot === "cooler" ? "방열·팬" : "흡기·팬"))?.evidence?.[0] ?? review.tested[slot]?.fact;
          return <div key={slot} data-part-quality={slot} className="px-3 py-3 sm:px-4">
            <div className="grid min-w-0 gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto]">
              <span className="min-w-0 break-words">
                <span className="mr-2 font-semibold text-cyan-100">{PC_PARTS[slot]}</span>{" "}{review.parts[slot]}
                {slot === "storage" ? <span className="ml-2 text-xs text-cyan-100">· {nand ?? "TLC·QLC 미확인"}</span> : null}
              </span>
              {slot !== "cpu" && <span className={`text-xs sm:text-right sm:text-sm ${stateColor}`}>
                <strong className="tabular-nums">{points === null ? reason : `${points.toFixed(1)}/5점`}</strong>
              </span>}
            </div>
            {ramDieEstimate && <RamDieEstimateNote estimate={ramDieEstimate} />}
            {slot === "ram" && <p className="mt-1 text-xs text-white/80" data-ram-warranty>
              램 단품 A/S · {(!review.configurationConflict && facts.find(item => item.label === "A/S")?.evidence?.[0]) || "기간 미확인"}
              {review.purchaseTerms && <> · 본체 보증 {review.purchaseTerms.warranty} <a className={sourceStyle} href={review.purchaseTerms.source} target="_blank" rel="noopener noreferrer">판매처 안내</a></>}
            </p>}
            {gpuGrade ? <p className="mt-1 text-xs font-medium text-cyan-100" data-gpu-grade>
              {gpuGrade.card ? `같은 칩 내 제품 등급 ${gpuGrade.card}` : "제품 등급은 세부 모델 확인 필요"}
            </p> : null}
            {gpuGrade?.raster ? <p className="mt-1 text-xs leading-5 text-white/80">
              같은 칩·VRAM의 11개 게임 실측 · QHD {gpuGrade.raster.qhd}fps · 4K {gpuGrade.raster.uhd}fps{" "}
              <a className={sourceStyle} href={gpuGrade.raster.source} target="_blank" rel="noopener noreferrer">측정 조건<span className="sr-only"> (새 창)</span></a>
            </p> : null}
            {summary ? <p className="mt-1 break-words text-sm leading-6 text-white/85" data-part-summary>{summary}</p> : null}
            {noise ? <p data-psu-noise className="mt-1 text-xs leading-5 text-cyan-100">
              파워 평균 소음 {noise.averageDbA}dBA ({noise.voltage}V 평균) · {noise.measuredOn} 시험{" "}
              <a className={sourceStyle} href={noise.source} target="_blank" rel="noopener noreferrer">Cybenetics<span className="sr-only"> (새 창)</span></a>
            </p> : null}
            {relevantIssue ? <p className="mt-1 break-words text-xs text-amber-100">{relevantIssue.text} <a className={sourceStyle} href={relevantIssue.source} target="_blank" rel="noopener noreferrer">이슈 출처<span className="sr-only"> (새 창)</span></a></p> : null}
            <div className="mt-1">
              <PcPartDetailsDrawer part={PC_PARTS[slot]} model={review.parts[slot]}>
              <div className="space-y-3">
              {!review.configurationConflict && slot !== "cpu" && slot !== "gpu" && slot !== "case" && slot !== "cooler" && review.tested[slot]?.fact ? <p className="break-words text-white/75">{review.tested[slot].fact}</p> : null}
              <dl className="grid gap-2 sm:grid-cols-2">
                {facts.flatMap(({ label, evidence }) => review.configurationConflict || !evidence || ["공식 이슈", "장착·간섭", "장착 한도", "칩 성능급"].includes(label) || (board && (label === "PCIe·레인 공유" || (label === "전원부" && board.power))) ? [] : [
                  <div key={label} className="min-w-0 rounded-lg bg-white/5 p-2.5">
                    <dt className="font-medium text-cyan-100">{label}</dt>
                    <dd className="break-words text-white/75">{evidence[0]} <a className={sourceStyle} href={evidence[1]} target="_blank" rel="noopener noreferrer">출처<span className="sr-only"> (새 창)</span></a></dd>
                  </div>
                ])}
              </dl>
              {board ? <MotherboardExpansion profile={board} system cpu={review.parts.cpu} /> : null}
              {lines.length > 0 && <div>
                <p className="font-medium text-white">점수 산정 근거</p>
                <dl className="mt-1 space-y-1 text-xs leading-5 text-white/80">
                  {lines.map(({ label, amount, source }, index) => <div key={label} className="flex flex-wrap gap-x-2">
                    <dt>{label}</dt><dd>{index === 0 && points !== null ? "기본 " : amount > 0 ? "+" : ""}{amount}점 · <a href={source} className={sourceStyle} target="_blank" rel="noopener noreferrer">근거</a></dd>
                  </div>)}
                </dl>
              </div>}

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
