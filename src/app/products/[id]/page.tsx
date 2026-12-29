import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CATALOG_PRODUCTS, getCatalogProduct } from "../../../lib/catalogData";
import { productVerificationStatus } from "../../../lib/productVerificationStatus";
import { catalogDate, PRODUCT_KIND_LABELS, productCategoryLabel } from "../../../lib/productCatalog";
import type { ProductSource } from "../../../lib/productCatalog";
import { pageMetadata } from "../../../lib/site";
import { getPriceView } from "../../../lib/prices";
import { getOfferAffiliateCodes } from "../../../lib/affiliateStore";
import { fmtWon, formatPriceTime, PriceAmount, PurchaseLink } from "../../../components/PriceOffer";
import { productHighlights } from "../../../lib/productFilters";
import FullPcConfiguration from "../../../components/FullPcConfiguration";
import FullPcPriceAssessment from "../../../components/FullPcPriceAssessment";
import PcSellerConfiguration from "../../../components/PcSellerConfiguration";
import { buildFullPcBoard, getFullPcPhoto, getMarketplaceFullPcReview } from "../../../lib/marketFullPc";
import marketplaceNotes from "../../../content/products/pcMarketplaceNotes.json";
import { getCaseOptionPhoto, getCaseOptions, getPartEditorial, getProductEditorial, getProductPhoto, productEditorialCheckedOn } from "../../../lib/productEditorial";
import ProductPhoto from "../../../components/ProductPhoto";
import CaseOptionGallery from "../../../components/CaseOptionGallery";
import { getProductBuyingNotes } from "../../../lib/productBuyingNotes";
import { productMarketplaceLinks } from "../../../lib/productMarketplace";
import MarketplacePriceLinks from "../../../components/MarketplacePriceLinks";
import MotherboardExpansion from "../../../components/MotherboardExpansion";
import MotherboardMedia from "../../../components/MotherboardMedia";
import { asrockRyzen9000Advisory, getMotherboardExpansion, getMotherboardMedia } from "../../../lib/motherboardExpansion";
import { gameTest } from "../../../lib/componentScores";
import { assessComponentQuality, componentEvidenceLabel } from "../../../lib/componentQuality";
import JsonLd from "../../../components/JsonLd";
import GuideCards from "../../../components/GuideCards";
import { SITE_URL } from "../../../lib/site";
import { listingPriceHref } from "../../../lib/pricePagination";
import SavedProductButton from "../../../components/SavedProductButton";
import { isIndexableComponent } from "../../../lib/componentDiscovery";

export function generateStaticParams() { return CATALOG_PRODUCTS.map(product => ({ id: product.id })); }

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const product = getCatalogProduct((await params).id);
  return product ? pageMetadata(`${product.name} 정보 | BLUEDEAL`, product.description, `/products/${product.id}`,
    !getMarketplaceFullPcReview(product.id) && !isIndexableComponent(product))
    : pageMetadata("등록된 상품이 없습니다 | BLUEDEAL", "상품 목록에서 다른 제품을 확인해 주세요.", undefined, true);
}

function Sources({ items }: { items: ProductSource[] }) {
  return <ul className="space-y-3">{items.map(source => <li key={source.url} className="min-w-0 text-sm leading-6"><a href={source.url} target="_blank" rel="noopener noreferrer" className="break-words text-cyan-200 underline underline-offset-4">{source.label.replace("条件確認", "조건 확인")}<span className="sr-only"> (새 창)</span></a>{source.observedAt ? <span className="mt-1 block text-xs text-white/60">확인 {catalogDate(source.observedAt)}</span> : <span className="mt-1 block text-xs text-white/60">기존 등록 출처 · 정확한 모델 상세 대조 필요</span>}</li>)}</ul>;
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = getCatalogProduct((await params).id);
  if (!product) notFound();
  if (product.listings.length || productMarketplaceLinks(product.id, []).length) await connection();
  const { data, now } = await getPriceView(product.category);
  const listingIds = new Set(product.listings.map(listing => listing.id));
  const offers = data.items.filter(item => listingIds.has(item.id));
  const highlights = productHighlights(product, offers);
  const isSystem = product.category === "fullpc" || product.category === "halfpc";
  const expansion = product.category === "motherboard" ? getMotherboardExpansion(product.id) : undefined;
  const boardMedia = expansion ? getMotherboardMedia(product.id) : undefined;
  const boardPlatform = expansion ? product.facts?.find(fact => fact.key === "platform")?.value : undefined;
  const board = product.category === "fullpc" ? buildFullPcBoard(data.items, now) : [];
  const fullPc = board.find(row => row.product.id === product.id);
  const configurationReview = fullPc?.review;
  const savings = fullPc?.savings;
  const marketplaceNote = marketplaceNotes[product.id as keyof typeof marketplaceNotes];
  const purchaseNote = marketplaceNote && "kind" in marketplaceNote;
  const comparison = marketplaceNote && "comparison" in marketplaceNote ? marketplaceNote.comparison : null;
  const editorial = getProductEditorial(product.id);
  const buyingNotes = getProductBuyingNotes(product);
  const documentedIssue = editorial?.issue ?? buyingNotes?.issue;
  const componentQuality = assessComponentQuality(product);
  const benchmark = gameTest(product, "qhd");
  const advantage = editorial?.advantage ?? buyingNotes?.advantage;
  const caution = editorial?.caution ?? buyingNotes?.caution;
  const fullPcPhoto = fullPc ? getFullPcPhoto(product.id) : undefined;
  const casePhoto = !fullPcPhoto && configurationReview ? getPartEditorial(configurationReview.parts.case)?.photo : undefined;
  const photo = fullPcPhoto ?? getProductPhoto(product.id) ?? casePhoto;
  const caseOptions = getCaseOptions(product.id);
  const productNotes = caseOptions
    ? product.notes.map(note => note === "제품군 기준입니다. 색상·패널·팬 구성에 따른 정확한 옵션은 확인 중입니다."
      ? "제조사에서 확인한 색상·패널 사진을 위에서 선택할 수 있습니다. 팬 구성과 국내 구매 가능 옵션은 판매처에서 확인하세요."
      : note)
    : product.notes;
  const marketLinks = productMarketplaceLinks(product.id, offers);
  const affiliateCodes = await getOfferAffiliateCodes([...offers, ...marketLinks]);
  const sponsoredMarketLinks = marketLinks.filter(link => affiliateCodes.has(link.goCode));
  const informationCheckedAt = product.sources.filter(source => /^manufacturer-(specifications|datasheet)$/.test(source.kind)).map(source => source.observedAt).filter((value): value is string => Boolean(value) && Number.isFinite(Date.parse(value!)) && Date.parse(value!) <= now).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
  const verification = productVerificationStatus(offers, now);
  return <article className="space-y-6">
    <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.description,
      url: `${SITE_URL}/products/${product.id}`, brand: { "@type": "Brand", name: product.brand },
      ...(product.manufacturerPartNumber ? { mpn: product.manufacturerPartNumber } : {}),
      additionalProperty: (product.facts ?? []).filter(fact => /^manufacturer-(specifications|datasheet)$/.test(fact.source.kind)).map(fact => ({ "@type": "PropertyValue", name: fact.key, value: componentEvidenceLabel(fact.value, fact.key) })) }} />
    <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "상품·가격비교", item: `${SITE_URL}/prices` },
      { "@type": "ListItem", position: 2, name: productCategoryLabel(product.category), item: `${SITE_URL}/prices/${product.category}` },
      { "@type": "ListItem", position: 3, name: product.name, item: `${SITE_URL}/products/${product.id}` },
    ] }} />
    <nav aria-label="상품 경로" className="flex flex-wrap gap-2 text-sm text-white/65"><Link href="/prices" className="text-cyan-200 hover:underline">상품·가격비교</Link><span aria-hidden="true">/</span><Link href={`/prices/${product.category}`} className="hover:underline">{productCategoryLabel(product.category)}</Link></nav>
    <header className={`bd-surface p-5 sm:p-7 ${photo ? "grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.7fr)]" : ""}`}>
      <div className="min-w-0">
      <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3 py-1 text-cyan-100">{productCategoryLabel(product.category)}</span><span className="rounded-full border border-white/15 px-3 py-1 text-white/75">{PRODUCT_KIND_LABELS[product.kind]}</span>{product.lifecycle === "listed-discontinued" ? <span className="rounded-full border border-amber-200/30 bg-amber-200/10 px-3 py-1 text-amber-100">제조사 단종 목록</span> : null}</div>
      {boardPlatform ? <p className="mt-3 text-sm font-medium text-cyan-100">{boardPlatform === "Intel" ? "인텔" : boardPlatform} 보드{boardMedia?.white ? " · 화이트" : ""}</p> : null}
      <p className="mt-5 text-sm text-white/65">{product.brand}</p><h1 className="mt-2 break-words text-2xl font-semibold leading-relaxed tracking-tight sm:text-3xl">{product.name}</h1><p className="mt-4 max-w-3xl text-sm leading-7 text-white/75">{product.description}</p><p className="mt-3 text-xs text-white/55">상품 관리번호 {product.referenceCode}</p>
      {highlights.length ? <dl className="mt-5 grid max-w-3xl gap-2 sm:grid-cols-3">{highlights.map(({ key, label, value }) => <div key={key} className="rounded-xl border border-white/15 bg-slate-950/25 p-3" data-spec-summary={key}>
        <dt className="text-xs text-white/70">{label}</dt><dd className="mt-1 break-words font-semibold text-cyan-100">{value}</dd>
      </div>)}</dl> : null}
      {expansion?.asrockAm5 || fullPc?.boardPurchaseHold ? <a href={expansion ? "#motherboard-expansion" : "#fullpc-configuration"} className="mt-3 inline-block rounded-lg border border-amber-200/30 bg-amber-200/5 px-3 py-2 text-sm font-medium text-amber-100 underline underline-offset-4">{asrockRyzen9000Advisory.title}</a> : null}
      <div className="mt-5 flex flex-wrap gap-3"><Link href={`/contact/write?from=products&product=${product.id}`} className="inline-flex min-h-11 items-center rounded-xl bg-cyan-200 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-100">상품 정보 수정·추가 요청</Link><Link href="/community/review" className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-4 py-3 text-sm text-white/80 hover:bg-white/10">사용기 게시판</Link></div>
      </div>
      {photo ? <div id="product-photo" className="min-w-0 scroll-mt-24">
        {casePhoto ? <p className="mb-2 text-sm text-white/75">기본 케이스 외관</p> : null}
        {caseOptions?.length ? <CaseOptionGallery key={product.id} options={caseOptions.map(option => ({ label: option.label, photo: getCaseOptionPhoto(option) }))} /> : <ProductPhoto photo={photo} />}
      </div> : null}
    </header>
    <div className="flex flex-wrap items-center gap-3"><SavedProductButton productId={product.id} /><Link href="/saved" className="inline-flex min-h-11 items-center text-sm text-cyan-200 underline">관심 상품 모아보기</Link></div>

    {boardMedia ? <MotherboardMedia media={boardMedia} brand={product.brand} /> : null}
    {isSystem ? <section id="fullpc-configuration" className="bd-surface-md scroll-mt-24 space-y-4 p-5 sm:p-6" aria-labelledby="fullpc-configuration-title">
      <h2 id="fullpc-configuration-title" className="text-xl font-semibold">{product.category === "fullpc" ? "완본체" : "반본체"} 기본 부품 구성</h2>
      {configurationReview && fullPc?.quality ? <FullPcConfiguration review={configurationReview} quality={fullPc.quality} /> : <PcSellerConfiguration product={product} quality={fullPc?.quality} />}
      {fullPc ? <FullPcPriceAssessment row={fullPc} /> : null}
      {marketplaceNote ? <div className="rounded-xl border border-amber-200/25 bg-amber-200/5 p-4 text-sm leading-6">
        <h3 className="font-semibold text-amber-100">{purchaseNote ? "판매 조건에서 확인할 점" : "구매 후기에서 확인할 점"}</h3>
        <p className="mt-1 text-white/80">{marketplaceNote.note}</p>
        <a href={marketplaceNote.source} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-cyan-200 underline">{marketplaceNote.reviewedOn} KST · {purchaseNote ? "판매 페이지" : "판매처 후기"}<span className="sr-only"> (새 창)</span></a>
        {"partSources" in marketplaceNote ? <ul className="mt-2 flex flex-wrap gap-x-4 text-cyan-200 underline underline-offset-4">
          {marketplaceNote.partSources.map(source => <li key={source.url}><a className="inline-flex min-h-11 items-center" href={source.url} target="_blank" rel="noopener noreferrer">{source.label}<span className="sr-only"> (새 창)</span></a></li>)}
        </ul> : null}
      </div> : null}
      {comparison ? <section className="rounded-xl border border-white/15 p-4 text-sm leading-6" aria-labelledby="same-tier-title">
        <h3 id="same-tier-title" className="font-semibold text-white">같은 CPU·GPU 급의 다른 구성</h3>
        <p className="mt-2 text-white/80">{comparison.name}의 기본 배송 포함 할인 표시가는 {fmtWon(comparison.price)}였습니다. 같은 날 확인한 이 상품의 할인 표시가 {fmtWon(comparison.evaluatedPrice)}보다 {fmtWon(comparison.evaluatedPrice - comparison.price)} 낮았습니다. 가격 확인 {formatPriceTime(comparison.checkedAt)}.</p>
        <p className="mt-2 text-white/80">할인 전 {fmtWon(comparison.basePrice)} · 첫 결제 카드 표시가 {fmtWon(comparison.cardPrice)}. {comparison.cardNote}</p>
        <p className="mt-2 text-white/80">다른 주요 부품은 {comparison.parts.join(" · ")}입니다.</p>
        <p className="mt-2 text-amber-100">{comparison.finding}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 text-cyan-200 underline underline-offset-4">
          <a className="inline-flex min-h-11 items-center" href={comparison.sellerUrl} target="_blank" rel="noopener noreferrer">가격 출처<span className="sr-only"> (새 창)</span></a>
          <a className="inline-flex min-h-11 items-center" href={comparison.partsUrl} target="_blank" rel="noopener noreferrer">판매처 부품표<span className="sr-only"> (새 창)</span></a>
          <a className="inline-flex min-h-11 items-center" href={comparison.gpuUrl} target="_blank" rel="noopener noreferrer">GPU 권장 파워<span className="sr-only"> (새 창)</span></a>
        </div>
      </section> : null}
    </section> : null}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        <section id="product-prices" className="bd-surface-md scroll-mt-24 p-5 sm:p-6" aria-labelledby="product-prices-title">
          <h2 id="product-prices-title" className="text-xl font-semibold">판매처별 가격·할인</h2>
          <p className="mt-3 text-sm leading-7 text-white/75">확인 시점의 가격입니다. 같은 모델·용량·옵션과 보증 조건인지 확인해 주세요. 전체 판매처의 최저가를 보장하지 않습니다.</p>
          {affiliateCodes.size ? <p className="mt-3 text-sm leading-7 text-white" role="note">이 페이지에는 제휴 링크가 포함되어 있습니다. 링크를 통해 구매가 이루어지면 블루딜이 일정 수수료를 받을 수 있습니다.</p> : null}
          {sponsoredMarketLinks.length ? <div className="mt-4 space-y-2">
            <MarketplacePriceLinks links={sponsoredMarketLinks} />
            <p className="text-xs leading-6 text-white/65">현재 판매가·배송비·할인 조건은 각 판매처에서 확인할 수 있습니다.</p>
          </div> : null}
          {offers.length ? <>
            {!affiliateCodes.size ? <p className="mt-3 text-sm leading-7 text-white" role="note">이 상품의 판매처 링크는 일반 링크입니다.</p> : null}
            <ul className="mt-5 space-y-5">{offers.map(item => <li key={item.id} className="rounded-xl border border-white/15 p-4">
              <h3 className="break-words font-semibold">{item.name}</h3>
              <p className="mt-2 break-words text-sm text-white/65">{[item.source, item.seller].filter(Boolean).join(" · ")}</p>
              {item.spec ? <p className="mt-2 text-sm leading-7 text-white/80">{item.spec}</p> : null}
              <div className="mt-4"><PriceAmount item={item} now={now} /></div>
              <div className="mt-4 flex flex-wrap items-start gap-3">
                <PurchaseLink item={item} affiliate={affiliateCodes.has(item.goCode ?? "")} />
                {isSystem ? <Link href={`/evaluate?${new URLSearchParams({ product: product.id, offer: item.id })}#calculator`} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-3 py-2 text-sm text-cyan-100 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">보완비 포함 비교</Link> : null}
              </div>
            </li>)}</ul>
          </> : <p className="mt-4 text-sm leading-7 text-white/70">블루딜에 기록된 판매가는 아직 없습니다.</p>}
          <Link href={`/prices/${product.category}`} className="mt-4 inline-flex min-h-11 items-center text-sm text-cyan-200 underline">같은 부품의 다른 상품 비교</Link>
        </section>
        {expansion ? <section id="motherboard-expansion" aria-labelledby="motherboard-expansion-title" className="bd-surface-md scroll-mt-24 space-y-3 p-5 sm:p-6">
          <h2 id="motherboard-expansion-title" className="text-xl font-semibold">SSD 장착·슬롯 공유</h2>
          <MotherboardExpansion profile={expansion} />
        </section> : null}
        {componentQuality ? <section aria-labelledby="component-quality-title" className="bd-surface-md p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="component-quality-title" className="text-xl font-semibold">단품 기준 확인</h2>
            <strong className="text-cyan-100 tabular-nums">
              {componentQuality.checked
                ? `충족 ${componentQuality.points}개 · 확인 ${componentQuality.checked}/5` : "평가 보류"}
            </strong>
          </div>
          <p className="mt-2 text-sm leading-6 text-white/75">
            기능과 자료가 각 기준을 충족하는지 확인합니다. 종합 성능이나 모든 용도에 대한 추천 순위가 아닙니다. {componentQuality.exact ? "근거가 확인된 항목만 집계합니다."
              : "제품군의 사양입니다. 판매 모델이 확정되면 점수를 매깁니다."}
          </p>
          {componentQuality.exact && componentQuality.checked > 0 && componentQuality.score === null ?
            <p className="mt-1 text-sm text-white/75">확인 결과에 따라 {componentQuality.points}~{componentQuality.max}/5점</p> : null}
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
            {componentQuality.criteria.map(criterion => <li key={criterion.label} className="py-3 text-sm">
              <span className={criterion.met === true ? "text-cyan-100" : criterion.met === false ? "text-amber-100" : "text-white/65"}>
                {criterion.met === true ? "충족" : criterion.met === false ? "미충족" : "근거 확인 필요"}
              </span>{" · "}{criterion.label}
              {criterion.evidence?.length ? <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                {criterion.evidence.map(({ value, source }) => <li key={`${source.url}:${value}`}>
                  <a className="break-words text-cyan-200 underline underline-offset-4" href={source.url} target="_blank" rel="noopener noreferrer">
                    {componentEvidenceLabel(value, criterion.label)}<span className="sr-only"> · 근거 (새 창)</span>
                  </a>
                </li>)}
              </ul> : null}
            </li>)}
          </ul>
        </section> : null}
        <section className="bd-surface-md p-5 sm:p-6"><h2 className="text-xl font-semibold">특징·상세 정보</h2>{product.features.length ? <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-white/80">{product.features.map(feature => <li key={feature}>{feature}</li>)}</ul> : <p className="mt-4 text-sm leading-7 text-white/70">추가 사양 자료를 확인하고 있습니다.</p>}
          {product.specifications.length ? <dl className="mt-5 divide-y divide-white/10 border-y border-white/10">{product.specifications.map(specification => <div key={`${specification.label}:${specification.value}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 py-3 text-sm"><dt className="text-white/60">{specification.label}</dt><dd className="break-words text-white/85">{componentEvidenceLabel(specification.value)}</dd></div>)}</dl> : null}
          {productNotes.length ? <div className="mt-5 rounded-xl border border-amber-200/25 bg-amber-200/5 p-4"><h3 className="text-sm font-semibold text-amber-100">옵션 확인사항</h3><ul className="mt-2 list-disc space-y-2 pl-4 text-sm leading-7 text-white/75">{productNotes.map(note => <li key={note}>{note}</li>)}</ul></div> : null}
        </section>
        <section className="bd-surface-md p-5 sm:p-6"><h2 className="text-xl font-semibold">장점·구매 전 확인</h2>
          {advantage && caution ? <>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-cyan-200/20 p-4"><dt className="font-semibold text-cyan-100">장점</dt><dd className="mt-2 text-sm leading-7 text-white/80">{advantage}</dd></div>
              <div className="rounded-xl border border-amber-200/20 p-4"><dt className="font-semibold text-amber-100">구매 전 확인</dt><dd className="mt-2 text-sm leading-7 text-white/80">{caution}</dd></div>
            </dl>
            {editorial ? <p className="mt-3 text-xs leading-6 text-white/70">{editorial.checkedOn ?? productEditorialCheckedOn} KST 확인 · <a className="text-cyan-200 underline" href={editorial.source} target="_blank" rel="noopener noreferrer">사양 근거<span className="sr-only"> (새 창)</span></a></p> : buyingNotes ? <details className="mt-3">
              <summary className="cursor-pointer text-sm text-cyan-200">사양 근거와 확인 날짜</summary>
              <div className="mt-3"><Sources items={buyingNotes.sources} /></div>
            </details> : null}
          </> : null}
          {product.strengths.length ? <div className="mt-5 space-y-5">{product.strengths.map(strength => <div key={strength.title}><h3 className="font-semibold text-cyan-100">{strength.title}</h3><p className="mt-2 text-sm leading-7 text-white/80">{strength.detail}</p><p className="mt-2 text-sm leading-7 text-white/65">{strength.conditions}</p><div className="mt-3"><Sources items={strength.sources} /></div></div>)}</div> : !advantage ? <p className="mt-4 text-sm leading-7 text-white/70">장점과 사용 조건은 추가 조사 중입니다.</p> : null}
          {documentedIssue ? <div className="mt-5 rounded-xl border border-amber-200/30 bg-amber-200/5 p-4">
            <h3 className="font-semibold text-amber-100">공식 공지로 확인한 이슈</h3>
            <p className="mt-2 text-sm leading-7 text-white/80">{documentedIssue.text}</p>
            <a className="mt-2 inline-block text-sm text-cyan-200 underline" href={documentedIssue.source} target="_blank" rel="noopener noreferrer">이슈 출처<span className="sr-only"> (새 창)</span></a>
          </div> : null}
          {product.issues.map(issue => <div key={issue.title} className="mt-5 rounded-xl border border-amber-200/30 bg-amber-200/5 p-4"><h3 className="font-semibold text-amber-100">{issue.title}</h3><p className="mt-3 text-sm leading-7 text-white/80">{issue.summary}</p><p className="mt-2 text-sm leading-7 text-white/70">{issue.conditions}</p><p className="mt-2 text-sm leading-7 text-white/85">{issue.action}</p><div className="mt-4"><Sources items={issue.sources} /></div></div>)}
        </section>
        <section className="bd-surface-md p-5 sm:p-6"><h2 className="text-xl font-semibold">후기·사용기</h2><p className="mt-4 text-sm leading-7 text-white/75">{product.reviewSummary ?? (marketplaceNote && !purchaseNote ? "구매자가 보고한 내용과 적용 범위를 위 부품 구성에 정리했습니다." : "이 상품과 동일한 모델·옵션의 구매 후기와 독립 리뷰는 추가 확인이 필요합니다.")}</p>{product.reviewSources.length ? <div className="mt-4"><Sources items={product.reviewSources} /></div> : null}<Link href="/community/review" className="mt-4 inline-flex min-h-11 items-center text-sm text-cyan-200 underline">커뮤니티 사용기 보기</Link></section>
      </div>

      <aside className="min-w-0 space-y-6">
        {isSystem ? <section className="bd-surface-md p-5 sm:p-6" aria-labelledby="pc-savings-title">
          <h2 id="pc-savings-title" className="text-lg font-semibold">조립 대비 절약률</h2>
          {savings ? <p className="mt-3 text-sm leading-7 text-cyan-100">동일 조건 개별 구매 대비 {fmtWon(Math.abs(savings.amount))} ({Math.abs(savings.percent).toFixed(1)}%) {savings.amount >= 0 ? "절약" : "추가 비용"}</p> :
            <p className="mt-3 text-sm leading-7 text-white/75">절약률 검증 대기. 동일 부품 8종의 당일 가격·배송비와 조립비, Windows·보증 조건이 확인되면 절약률을 계산합니다.</p>}
          <Link href="/evaluate" className="mt-3 inline-flex min-h-11 items-center text-sm text-cyan-200 underline">직접 확인한 구성 비용 계산하기</Link>
          <Link href={`/prices/${product.category}#${product.category === "fullpc" ? "fullpc-picks" : "today-pc"}`} className="block text-sm text-cyan-200 underline py-3">오늘의 가격·부품 구성 비교</Link>
        </section> : null}
        <section className="bd-surface-md p-5 sm:p-6" data-product-verification><h2 className="text-lg font-semibold">확인 상태</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div><dt className="text-white/60">항목 기준</dt><dd className="mt-1">{PRODUCT_KIND_LABELS[product.kind]}</dd></div>
            <div><dt className="text-white/60">국내 판매·보증</dt><dd className="mt-1">{product.domesticState === "listing-observed" ? "판매 표기 확인 · 보증 조건 별도 확인" : "확인 필요"}</dd></div>
            <div><dt className="text-white/60">정확한 제조사 품번</dt><dd className="mt-1 break-words">{product.manufacturerPartNumber ?? (product.kind === "product-family" ? "제품군 기준 · 개별 모델 확인 필요" : "확인 필요")}</dd></div>
            <div><dt className="text-white/60">판매처 가격 확인</dt><dd className="mt-1">{verification.price}{verification.priceCheckedAt ? <time className="mt-1 block text-xs text-white/65" dateTime={verification.priceCheckedAt}>최근 확인 {formatPriceTime(verification.priceCheckedAt)}</time> : null}</dd></div>
            <div><dt className="text-white/60">판매처 재고 확인</dt><dd className="mt-1">{verification.stock}{verification.stockCheckedAt ? <time className="mt-1 block text-xs text-white/65" dateTime={verification.stockCheckedAt}>최근 확인 {formatPriceTime(verification.stockCheckedAt)}</time> : null}</dd></div>
            <div><dt className="text-white/60">공식 사양 자료 최근 확인일</dt><dd className="mt-1">{catalogDate(informationCheckedAt)}</dd></div>
          </dl>
          <p className="mt-4 text-xs leading-6 text-white/65">가격·재고는 확인 시점의 기록으로 이후 달라질 수 있습니다. 쿠폰·카드 조건은 판매처별 표시를 확인하세요. 사양별 근거와 날짜는 아래 출처에서 확인할 수 있습니다.</p>
          {product.lifecycle === "listed-current" ? <p className="mt-5 text-xs leading-6 text-white/65">제조사 현행 목록에 포함된 항목입니다. 국내 판매 또는 재고 보유를 뜻하지 않습니다.</p> : null}
        </section>
        <section className="bd-surface-md p-5 sm:p-6"><h2 className="text-lg font-semibold">공식 자료·출처</h2><div className="mt-4"><Sources items={product.sources} /></div></section>
        {product.listings.length ? <section className="bd-surface-md p-5 sm:p-6"><h2 className="text-lg font-semibold">판매처 연결</h2><p className="mt-3 text-sm leading-7 text-white/70">가격 확인일과 옵션을 함께 확인해 주세요.</p><ul className="mt-4 space-y-3">{product.listings.map(listing => <li key={listing.id}><Link href={listingPriceHref(listing.pricePage)} className="inline-flex min-h-11 items-center text-sm text-cyan-200 underline">{listing.merchant} 등록 가격표 보기</Link><p className="break-words text-xs leading-6 text-white/60">{listing.seller}</p></li>)}</ul></section> : null}
      </aside>
    </div>
    <section className="space-y-4"><h2 className="text-xl font-semibold">함께 읽을 구매 가이드</h2><GuideCards category={product.category} /></section>
  </article>;
}
