import Link from "next/link";
import { normalizeOutboundUrl } from "../lib/affiliate";
import { getOfferAffiliateCodes, getStoredAffiliateMappings } from "../lib/affiliateStore";
import type { FullPcBoardRow } from "../lib/marketFullPc";
import { bestSinglePartDiscount } from "../lib/dailyPartQuote";
import { PC_PARTS } from "../lib/dailyPc";
import { pcMarketGroup } from "../lib/pcMarketGroups";
import { fmtWon, formatPriceTime } from "./PriceOffer";

const discountLabels = { instant: "즉시할인가", coupon: "쿠폰 적용가", card: "카드 적용가" };

export default async function FullPcPriceAssessment({ row }: { row: FullPcBoardRow }) {
  const { priceComparison, priceBasket, priceHold, quality, total, offer } = row;
  const price = total === null ? "확인 필요" : fmtWon(total);
  const previous = !row.checkedToday || row.unavailable;
  const partDifference = priceComparison ? priceComparison.basket.total - priceComparison.purchaseTotal : null;
  const discountExample = priceComparison ? bestSinglePartDiscount(priceComparison.basket.parts) : undefined;
  const discountedBasket = discountExample && priceComparison ? priceComparison.basket.total - discountExample.saved : null;
  const discountedDifference = discountedBasket !== null && priceComparison ? discountedBasket - priceComparison.purchaseTotal : null;
  const quoteLinks = priceBasket?.parts.flatMap(part => [part.ordinary, ...part.discounts]) ?? [];
  const [affiliates, mappings] = await Promise.all([
    getOfferAffiliateCodes(quoteLinks),
    getStoredAffiliateMappings(quoteLinks.filter(link => !link.goCode).map(link => link.source)),
  ]);
  const quoteLink = (quote: { source: string; goCode?: string }) => {
    const stored = mappings.get(normalizeOutboundUrl(quote.source) ?? "");
    const code = stored?.code ?? quote.goCode;
    const sponsored = stored || (code && affiliates.has(code));
    return { href: code ? `/go/${code}` : quote.source, rel: sponsored ? "sponsored noopener noreferrer" : "noopener noreferrer" };
  };

  return <section id="fullpc-price-assessment" aria-labelledby="fullpc-price-title" className="space-y-3 rounded-xl border border-cyan-200/20 bg-slate-950/30 p-4">
    <h3 id="fullpc-price-title" className="font-semibold text-white">완본체 점수와 비교 근거</h3>
    <dl className="grid gap-2 text-sm sm:grid-cols-3">
      <div className="rounded-lg bg-white/5 p-3">
        <dt className="text-xs text-white/75">부품 평균</dt>
        <dd className="mt-1 font-semibold tabular-nums text-cyan-100">{quality?.displayScore != null ? `${quality.displayScore}/5점 · ${quality.rated}/${quality.eligible}종 평가` : row.review?.configurationConflict ? "출고 구성 확인 필요" : "판매처 부품표 확인 필요"}</dd>
      </div>
      <div className="rounded-lg bg-white/5 p-3">
        <dt className="text-xs text-white/75">가격 점수</dt>
        <dd className="mt-1 font-semibold tabular-nums text-cyan-100">{priceComparison ? `${priceComparison.points.toFixed(1)}/40점` : priceBasket
          ? `오늘 단품가 ${priceBasket.parts.length}/8종 확인` : "가격 비교 근거 확인 필요"}</dd>
      </div>
      <div className="rounded-lg bg-white/5 p-3">
        <dt className="text-xs text-white/75">{previous ? "이전 배송 포함 가격" : "배송 포함 기본가"}</dt>
        <dd className="mt-1 font-semibold tabular-nums text-white">{price}</dd>
        {offer?.checkedAt ? <dd className="mt-1 text-xs text-white/70">{formatPriceTime(offer.checkedAt)}</dd> : null}
      </div>
    </dl>
    {priceComparison ? <div className="space-y-2 text-sm leading-6 text-white/80">
      <p>당일 동일 부품 8종의 배송 포함 일반 주문가 합계는 <strong className="text-cyan-100">{fmtWon(priceComparison.basket.total)}</strong>입니다.</p>
      {priceComparison.purchaseTotal !== total ? <p>완본체 배송 포함 일반 주문가 <strong className="text-cyan-100">{fmtWon(priceComparison.purchaseTotal)}</strong> · 자동 적용 할인 반영</p> : null}
      {partDifference !== null ? <p>
        동일 부품 직접 구매 대비 완본체는 {partDifference === 0 ? "같은 가격입니다." : <strong className="text-cyan-100">
          {fmtWon(Math.abs(partDifference))} ({Math.abs(partDifference / priceComparison.basket.total * 100).toFixed(1)}%) {partDifference > 0 ? "저렴합니다." : "높습니다."}
        </strong>}
      </p> : null}
      {row.savings ? <p className="rounded-lg bg-white/5 p-3">
        같은 조립·운영체제·보증 조건까지 맞춘 총비용 비교 · <strong className="text-cyan-100">
          {row.savings.amount === 0 ? "같은 가격" : `${fmtWon(Math.abs(row.savings.amount))} (${Math.abs(row.savings.percent).toFixed(1)}%) ${row.savings.amount > 0 ? "절약" : "추가 비용"}`}
        </strong>
      </p> : <p className="text-xs text-white/70">같은 조립·운영체제·보증 조건의 총비용 비교는 별도 견적이 확인되면 표시합니다.</p>}
      <p className="text-xs text-white/70">가격 점수는 개별 부품 주문가 합계 ÷ 완본체 주문가 × 40이며, 최대 40점입니다. 일반 주문 화면에 적용된 자동 할인을 포함합니다. 쿠폰·카드 조건은 아래에서 확인하세요.</p>
      {discountExample && discountedBasket !== null && discountedDifference !== null ? <div className="rounded-lg border border-white/10 bg-white/5 p-3">
        <p className="font-medium text-cyan-100">단품 할인 적용 예시 · 배송 포함 {fmtWon(discountedBasket)}</p>
        <p>{discountExample.model}의 {discountLabels[discountExample.kind]}를 적용하고 다른 부품은 일반 주문가로 계산했습니다.</p>
        <p>이 경우 완본체 일반 주문가는 {discountedDifference === 0 ? "같습니다." : `${fmtWon(Math.abs(discountedDifference))} (${Math.abs(discountedDifference / discountedBasket * 100).toFixed(1)}%) ${discountedDifference > 0 ? "저렴합니다." : "높습니다."}`}</p>
        <p className="text-xs text-white/75">{discountExample.note}</p>
      </div> : null}
      {priceComparison.discounts.length ? <div className="rounded-lg border border-white/10 bg-white/5 p-3">
        <p className="font-medium text-cyan-100">완본체 할인 적용 예시</p>
        {priceComparison.discounts.map(deal => {
          const saved = priceComparison.basket.total - deal.total;
          return <p key={deal.kind}>
            {discountLabels[deal.kind]} 배송 포함 {fmtWon(deal.total)} · 개별 부품 일반 주문가보다
            {" "}{saved === 0 ? "같은 가격" : `${fmtWon(Math.abs(saved))} (${(Math.abs(saved) / priceComparison.basket.total * 100).toFixed(1)}%) ${saved > 0 ? "낮음" : "높음"}`}
            <span className="block text-xs text-white/75">{deal.note}</span>
          </p>;
        })}
      </div> : null}
    </div> : <p className="text-sm leading-6 text-amber-100">{priceBasket?.missing.length
      ? `당일 동일 옵션의 판매가·배송비 확인이 남은 부품 · ${priceBasket.missing.map(slot => PC_PARTS[slot]).join(", ")}`
      : priceHold ?? "같은 부품 8종의 오늘 판매가와 배송비가 모두 확인되면 가격 점수를 표시합니다."}</p>}
    {priceBasket?.parts.length ? <details className="rounded-lg border border-white/10 px-3 py-2 text-sm leading-6 text-white/80">
        <summary className="cursor-pointer">부품별 가격·할인·판매처</summary>
        {affiliates.size || mappings.size ? <p className="py-2 text-xs leading-5 text-white/75" role="note">
          일부 구매 링크를 통해 구매가 이루어지면 블루딜이 일정 수수료를 받을 수 있습니다.
        </p> : null}
        <ul className="divide-y divide-white/10">
          {priceBasket.parts.map(part => <li key={part.slot} className="break-words py-2">
            <a {...quoteLink(part.ordinary)} target="_blank" className="text-cyan-200 underline">{PC_PARTS[part.slot]} · {part.model}</a>
            <span className="block text-xs text-white/75">{fmtWon(part.ordinary.total)} 배송 포함 · {part.quantity}개 · 배송 {fmtWon(part.ordinary.shipping)} · {formatPriceTime(part.ordinary.checkedAt)}</span>
            {"amount" in part.ordinary ? <p className="text-xs text-white/75">{part.ordinary.note}</p> : null}
            {part.discounts.map(discount => <p key={discount.kind} className="mt-1 text-xs">
              <a {...quoteLink(discount)} target="_blank" className="text-cyan-200 underline">
                {discountLabels[discount.kind]} {fmtWon(discount.total)} 배송 포함
              </a>
              <span className="block text-white/75">{discount.note}
                {discount.endsAt ? ` · ${formatPriceTime(discount.endsAt)} 종료` : discount.endsOn ? ` · ${discount.endsOn} 종료` : ""}
              </span>
            </p>)}
          </li>)}
        </ul>
      </details> : null}
    <div className="flex flex-wrap gap-x-5 text-sm text-cyan-200 underline underline-offset-4">
      <a href="#product-prices" className="inline-flex min-h-11 items-center">판매처 가격·할인 조건 보기</a>
      <Link prefetch={false} href={`/prices/fullpc?pc=${pcMarketGroup(row).key}#fullpc-picks`} className="inline-flex min-h-11 items-center">같은 CPU·GPU 조합 보기</Link>
    </div>
  </section>;
}
