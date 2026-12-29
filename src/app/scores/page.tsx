import Link from "next/link";
import { CATALOG_PRODUCTS, getCatalogProduct } from "../../lib/catalogData";
import { assessComponentQuality, componentEvidenceLabel } from "../../lib/componentQuality";
import { currentTotal, fitScore, gameTest, gpuTest, profiles, type Profile } from "../../lib/componentScores";
import { gpuRasterFps } from "../../lib/fullPcTiers";
import { getPriceView } from "../../lib/prices";
import { PRODUCT_CATEGORIES, type CatalogProduct } from "../../lib/productCatalog";
import { pageMetadata } from "../../lib/site";
import { ScorePicker, ValueComparison } from "./ScorePicker";

export const metadata = pageMetadata("부품 점수 비교 | 블루딜", "CPU와 그래픽카드의 게임 실측 성능, 부품 9종의 용도별 사양과 가격을 비교합니다.", "/scores");
export const dynamic = "force-dynamic";

const categories = PRODUCT_CATEGORIES.filter(c => !["halfpc", "fullpc", "bundle"].includes(c.key));
const chips = Object.keys(gpuRasterFps).map(name => ({ id: "chip-" + name.replaceAll(" ", "-"), name }));
const sourceStyle = "text-blue-300 underline underline-offset-4";
const activeStyle = "inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold ";
function exact(p: CatalogProduct) { return p.kind !== "product-family" && p.kind !== "listed-wattage-option"; }
function text(v: string | string[] | undefined) { return typeof v === "string" ? v : ""; }

export default async function ScorePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const product = text(params.product);
  const isChip = chips.some(c => c.id === product);
  const preferred = isChip ? "gpu" : getCatalogProduct(product)?.category ?? text(params.category);
  const category = categories.find(c => c.key === preferred)?.key ?? "gpu";
  const profile: Profile = params.profile === "gaming" || params.profile === "tuning" ? params.profile : "daily";
  const resolution = params.resolution === "uhd" ? "uhd" : "qhd";
  const available = CATALOG_PRODUCTS.filter(p => p.category === category && exact(p));
  const options = [
    ...(category === "gpu" ? chips.map(c => ({ ...c, name: c.name + " · 칩 기준" })) : []),
    ...available.map(({ id, name }) => ({ id, name })),
  ];
  const invalid = product && !options.some(o => o.id === product);
  const first = invalid ? "" : product || (category === "gpu" ? "chip-RX-9070-16GB" : options[0]?.id ?? "");
  const peer = text(params.compare) || (!params.product && category === "gpu" ? "chip-RTX-5060-TI-16GB" : "");
  const second = first && peer !== first && options.some(o => o.id === peer) ? peer : "";
  const url = (settings: Record<string,string>) => "/scores?" + new URLSearchParams({ category, product: first, compare: second, profile, resolution, ...settings });
  const { data: priceData, now } = await getPriceView(category);
  const rows = [first, second].filter(Boolean).map(id => {
    const part = available.find(p => p.id === id);
    const name = options.find(o => o.id === id)!.name;
    const chip = chips.find(c => c.id === id);
    const test = part ? gameTest(part, resolution) : chip ? gpuTest(chip.name, resolution) : null;
    const ids = new Set(part?.listings.map(l => l.id));
    const price = currentTotal(priceData.items.filter(offer => ids.has(offer.id)), now);
    const fit = part ? fitScore(part, assessComponentQuality(part), profile) : null;
    return { name, part, test, fit, price, id };
  });
  const benchmarked = rows.flatMap(row => row.test ? [{ name: row.name, ratio: row.test.ratio, price: row.price?.total ?? null }] : []);
  return <div className="space-y-5">
    <header>
      <h1 className="text-2xl font-extrabold">부품 점수 비교</h1>
      <p className="mt-2 text-sm leading-6 text-slate-300">같은 종류의 부품을 두 개까지 골라 보세요. 게임 성능과 용도별 사양을 따로 비교할 수 있어요.</p>
    </header>
    <nav aria-label="부품 종류" className="bd-scroll-row flex gap-1 overflow-auto">
      {categories.map(c => <Link key={c.key} href={"/scores?category=" + c.key + "&profile=" + profile} prefetch={false}
        aria-current={c.key === category ? "page" : undefined} className={activeStyle + (c.key === category ? "bg-[#2060d1]" : "bg-[#182334] text-slate-300 hover:text-blue-300")}>{c.label}</Link>)}
    </nav>
    {invalid && <p role="alert" className="text-sm text-amber-200">정확한 모델이 확인되지 않아 점수를 보류했어요. 제품군이나 출력 옵션 대신 단품을 선택해 주세요.</p>}
    <ScorePicker key={[category, first, second].join("/")} options={options} first={first} second={second} profile={profile} resolution={resolution}/>
    <div className="flex flex-wrap justify-between gap-2">
      {rows.some(r => r.part) && <nav aria-label="용도별 배점" className="flex gap-1">
        {Object.entries(profiles).map(([key, name]) => <Link key={key} href={url({ profile: key })} prefetch={false} scroll={false}
          aria-current={key === profile ? "true" : undefined} className={activeStyle + (key === profile ? "bg-blue-500/20 text-blue-200" : "text-slate-400 hover:text-white")}>{name}</Link>)}
      </nav>}
      {category === "gpu" && <nav aria-label="해상도" className="flex gap-1">
        {["qhd", "uhd"].map(key => <Link key={key} href={url({ resolution: key })} prefetch={false} scroll={false}
          aria-current={key === resolution ? "true" : undefined} className={activeStyle + (key === resolution ? "bg-blue-500/20 text-blue-200" : "text-slate-400 hover:text-white")}>{key === "qhd" ? "QHD" : "4K"}</Link>)}
      </nav>}
    </div>
    <div className={"grid gap-4 " + (second ? "lg:grid-cols-2" : "")}>
      {rows.map(({ name, part, fit, test, price, id }) => <article key={id} className="bd-surface min-w-0 p-5">
        <h2 className="text-lg font-bold">{name}</h2>
        {test ? <div className="my-4">
          <div className="flex items-center justify-between text-sm text-slate-300">
            <span>게임 성능 · {test.value}</span><strong className="text-xl text-blue-300">{(test.ratio * 10).toFixed(2)} / 10</strong>
          </div>
          <div className="my-2 h-2 overflow-hidden rounded-full bg-[#2b394f]"><div className="h-full rounded-full bg-[#549cff]" style={{ width: (test.ratio * 100) + "%" }}/></div>
          <p className="text-xs leading-6 text-slate-400">{test.scenario} · <a href={test.source} className={sourceStyle} target="_blank" rel="noopener noreferrer">Tom’s Hardware 실측</a></p>
        </div> : (category === "cpu" || category === "gpu") && <p className="my-4 text-sm text-slate-300">동일 조건의 게임 실측이 없어 성능 점수를 보류합니다.</p>}
        {fit && <section className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h3 className="font-semibold">{profiles[profile]} 적합도</h3>
            <strong className="text-lg text-teal-200">{!fit.known ? "평가 보류" : (fit.score ?? (fit.min + "–" + fit.max)) + " / 10"}</strong>
          </div>
          <p className="my-3 text-xs text-slate-300">근거 확인 {fit.known * 10}% {fit.known > 0 && fit.known < 10 && "· 미확인 항목에 따른 가능 범위"}</p>
          <ul className="divide-y divide-white/[.07]">{fit.rows.map(row => <li key={row.label} className="grid grid-cols-[1fr_auto] items-baseline gap-3 py-3 text-sm">
            <div>{row.label}
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-400">{row.evidence?.map((item,i) =>
                <a key={i} className={sourceStyle} href={item.source.url} target="_blank" rel="noopener noreferrer">{componentEvidenceLabel(item.value, row.label)}</a>)}</div>
            </div>
            <div className={!row.weight || row.met === null ? "text-slate-400" : row.met ? "text-teal-200" : "text-orange-200"}>
              {!row.weight ? "참고" : row.met === null ? "미확인 · " + row.weight + "점" : (row.met ? row.weight : 0) + " / " + row.weight + "점"}
            </div>
          </li>)}</ul>
        </section>}
        {part ? <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm">
          <span className="text-slate-300">{price ? "배송 포함 " + price.total.toLocaleString("ko-KR") + "원 · " + new Date(price.checkedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "가격·재고·배송비 재확인 필요"}</span>
          <Link href={"/products/" + part.id} prefetch={false} className="bd-subtle text-blue-300">사양과 가격 보기 →</Link>
        </div> : <p className="text-sm leading-6 text-slate-300">그래픽 칩과 메모리 용량 기준입니다. 소음·온도·보증은 세부 모델을 선택해 확인하세요.</p>}
      </article>)}
    </div>
    {benchmarked.length > 0 && <ValueComparison key={first + "/" + second} rows={benchmarked}/>}
    <details className="bd-surface p-5 text-sm leading-7 text-slate-300" open>
      <summary className="cursor-pointer font-semibold text-white">점수를 읽는 방법</summary>
      <p className="mt-3">게임 성능은 같은 테스트의 기준 모델을 10점으로 환산합니다. CPU는 FHD 게임 지수, 그래픽카드는 업스케일링과 프레임 생성을 끈 래스터 평균으로 계산합니다. 해상도나 부품 종류가 다른 점수는 합산하지 않습니다.</p>
      <p>사양 적합도는 블루딜이 용도에 따라 배분한 10점 중 기준을 충족한 점수의 합입니다. 확인된 배점의 비율을 근거 확인율로 표시합니다. 미확인 항목은 충족 여부에 따라 하한과 상한을 나눠 표시합니다. 메모리 슬롯 수는 확장성과 오버클럭에 각각 장단점이 있어 참고만 합니다.</p>
      <p>자동 가격은 24시간 안에 가격과 재고가 모두 확인된 동일 상품 중 배송비가 명시된 최저 합계입니다. 리퍼 표기, 별도 쿠폰과 카드 할인은 제외합니다. 판매 수수료와 게시글 인기도는 점수에 영향을 주지 않습니다.</p>
      <p>부품 점수는 소켓·전원·장착 공간 호환을 보장하지 않습니다. 완본체의 5점 구성 평가는 판매처가 공개한 실제 조합을 별도 기준으로 검토합니다.</p>
      <Link href="/community/hardware/write?type=question" prefetch={false} className="bd-subtle text-blue-300">하드웨어 게시판에 질문하기 →</Link>
    </details>
  </div>;
}
