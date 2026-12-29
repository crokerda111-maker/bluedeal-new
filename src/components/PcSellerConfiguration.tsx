import type { CatalogProduct } from "../lib/productCatalog";
import { pcCatalogConfiguration } from "../lib/pcCatalogConfiguration";
import { getBoardPartExpansion } from "../lib/motherboardExpansion";
import { getPartEditorial } from "../lib/productEditorial";
import { formatPriceTime } from "./PriceOffer";
import MotherboardExpansion from "./MotherboardExpansion";
import RamDieEstimateNote from "./RamDieEstimateNote";
import type { assessMarketplaceFullPc } from "../lib/marketplacePcQuality";

export default function PcSellerConfiguration({ product, quality }: { product: CatalogProduct; quality?: ReturnType<typeof assessMarketplaceFullPc> }) {
  const fields = pcCatalogConfiguration(product);
  const boardNames = fields.find(field => field.key === "board")?.values;
  const cpuNames = fields.find(field => field.key === "cpu")?.values;
  const board = boardNames?.length === 1 ? getBoardPartExpansion(boardNames[0]) : undefined;
  const orderedEvidence = product.sources.filter(source =>
    source.kind === "retailer-component-table" || source.kind === "retailer-listing" || source.kind === "retailer-availability"
  ).sort((a, b) => Date.parse(b.observedAt ?? "") - Date.parse(a.observedAt ?? ""));
  const listing = orderedEvidence.find(source => source.kind !== "retailer-component-table");
  const evidence = [
    ...(listing ? [listing] : []),
    ...orderedEvidence.filter(source => source.kind === "retailer-component-table"),
  ];
  const confirmed = fields.filter(field => field.values.length > 0);
  const missing = fields.filter(field => !field.values.length).map(field => field.label);
  return <div className="text-sm leading-6">
    {quality && <p className="mb-3 text-white/75">판매처 부품표에서 모델과 사양을 확인한 항목만 표시합니다. CPU와 내장 그래픽은 채점에서 제외하고, 출고 구성을 확인할 때까지 완본체 구성 평가는 보류합니다.</p>}
    {confirmed.length || quality ? <>
    <dl className="divide-y divide-white/10 border-y border-white/10">
      {(quality ? fields.filter(field => field.values.length || quality.slots.some(part => part.slot === field.key)) : confirmed).map(({ key, label, values, source }) => {
        const rating = quality?.slots.find(part => part.slot === key);
        const editorial = values.length === 1 ? getPartEditorial(values[0]) : undefined;
        return <div key={key} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 py-2.5" data-pc-part={key} data-part-quality={rating?.slot}>
        <dt className="text-white/75">{label}</dt>
        <dd className="min-w-0 break-words">
          {values.join(" / ") || "출고 모델 미확인"}
          {rating && key !== "cpu" && <strong className="ml-2 tabular-nums">{rating.points === null ? rating.reason : `${rating.points.toFixed(1)}/5점`}</strong>}
          {rating && rating.points !== null && <details className="mt-1 text-xs text-white/75">
            <summary className="cursor-pointer text-cyan-200">점수 산정 근거</summary>
            {rating.lines.map(line => <p key={line.label}>{line.label} · {line.amount > 0 ? "+" : ""}{line.amount}점 <a className="text-cyan-200 underline" href={line.source}>근거</a></p>)}
          </details>}
          {rating?.ramDieEstimate && <RamDieEstimateNote estimate={rating.ramDieEstimate} />}
          {rating?.slot === "ram" && <p data-ram-warranty className="mt-1 text-xs text-white/80">램 단품 A/S · {rating.facts.find(fact => fact.label === "A/S")?.evidence?.[0] ?? "기간 미확인"}
            {" · 본체 보증 "}{fields.find(field => field.key === "warranty")?.values.join(" / ") || "기간 미확인"}</p>}
          <span className="mt-1 block text-xs text-white/65">{source}{values.length > 1 ? " · 주문 옵션에 따라 달라집니다" : ""}</span>
          {editorial ? <details className="mt-2 text-xs text-white/80">
            <summary className="cursor-pointer text-cyan-100">부품 사양·구매 전 확인</summary>
            <p className="mt-1">{editorial.advantage}</p>
            <p className="mt-1 text-amber-100">{editorial.caution}</p>
            <a className="mt-1 inline-block text-cyan-200 underline" href={editorial.source} target="_blank" rel="noopener noreferrer">사양 출처 <span className="sr-only">(새 창)</span></a>
          </details> : null}
        </dd>
      </div>;
      })}
    </dl>
    {missing.length ? <p className="mt-3 text-amber-100">판매처 확인 필요 · {missing.join(", ")}</p> : null}
    </> : <p className="text-amber-100">판매처 부품표에서 기본 구성을 확인해야 합니다.</p>}
    {board ? <details className="mt-3 rounded-xl border border-white/15 p-3">
      <summary className="min-h-11 cursor-pointer py-2 text-cyan-100">메인보드 SSD 장착·슬롯 공유</summary>
      <MotherboardExpansion profile={board} system cpu={cpuNames?.length === 1 ? cpuNames[0] : undefined} />
    </details> : null}
    <p className="mt-3 text-white/75">절약률은 실제 출고 모델과 보증을 맞춘 개별 구매 총액을 확인하면 표시합니다.</p>
    {evidence.length ? <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/75">
      {evidence.map(source => <li key={source.url}>
          <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-cyan-200 underline underline-offset-4">{source.label} <span className="sr-only">(새 창)</span></a> · {formatPriceTime(source.observedAt ?? undefined)}
        </li>)}
    </ul> : null}
  </div>;
}
