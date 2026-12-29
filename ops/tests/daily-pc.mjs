import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { currentSupplementalPcs, kstDay, PC_PARTS, PC_SCORE_RULES, rankDailyPcs, pcPartReview } from "../../src/lib/dailyPc.ts";

registerHooks({ resolve(specifier, context, next) {
  if (["./pcModelNames", "./dailyPc", "./fullPcTiers", "./prebuiltPartRating", "./motherboardExpansion"].includes(specifier)) return next(`${specifier}.ts`, context);
  if (specifier.endsWith(".json")) return { ...next(specifier, context), importAttributes: { type: "json" } };
  return next(specifier, context);
} });
const { parseCompuzonePc, discoverCompuzonePcs, compuzonePcUrl } = await import("../../src/lib/pcCompuzone.ts");
const { matchFullPcObservation, scoreFullPcParts, separatePcTotal } = await import("../../src/lib/fullPcReview.ts");
const { fullPcBestCpu, fullPcGpuChip, fullPcGpuRasterBenchmark, fullPcTier, fullPcComparisonKey, fullPcPricePoints, rankComparableFullPcs } = await import("../../src/lib/fullPcTiers.ts");
const { homeMarketPcs, marketPcsUnderBudget, parsePcBudget, pcMarketGroup } = await import("../../src/lib/pcMarketGroups.ts");
const { cpuModel, gpuModel } = await import("../../src/lib/pcModelNames.ts");
const { default: fullPcReviews } = await import("../../src/content/fullPcReviews.json", { with: { type: "json" } });
const { default: fullPcSnapshot } = await import("../../src/content/fullPcVerifiedSnapshot.json", { with: { type: "json" } });

const at = "2026-11-22T00:03:00Z";
const now = Date.parse("2026-11-22T01:00:00Z");

test("추가 확인 구성은 당일 자료만 표시하고 판매번호 중복을 제거한다", () => {
  const row = { sourceId: "one", state: "observed", checkedAt: at };
  const other = { ...row, sourceId: "two" };
  assert.deepEqual(currentSupplementalPcs([row, row, other], [row], now), [other]);
  const newer = { ...row, checkedAt: "2026-11-22T00:30:00Z" };
  assert.deepEqual(currentSupplementalPcs([newer], [row], now), [newer]);
  assert.deepEqual(currentSupplementalPcs([row], [newer], now), []);
  assert.deepEqual(currentSupplementalPcs([row], [], now + 86400_000), []);
  assert.deepEqual(currentSupplementalPcs([{ ...row, state: "sold-out" }], [], now), []);
});

test("완본체 추천은 검증된 조합만 서로 다른 모델로 묶고 인텔 14세대는 제외한다", () => {
  const candidate = (id, cpu, gpu) => ({
    product: { id, category: "fullpc", name: cpu + " " + gpu }, cpu, gpu, total: 2000000, checkedToday: true,
    offer: { source: "G마켓", availability: "in-stock", availabilityCheckedAt: at },
    recommendation: { amount: 200_000, percent: 9 },
    priceComparison: { points: 40 },
    quality: { score: 4 },
    priceHold: null,
  });
  const a = candidate("a", "Ryzen 9600X", "GeForce RTX 5070 Ti 16GB");
  assert.deepEqual(pcMarketGroup(a), { key: "ryzen-9600x-rtx-5070-ti", label: "Ryzen 9600X + RTX 5070 Ti", gpu: "RTX 5070 TI" });
  assert.match(pcMarketGroup({ ...a, product: { ...a.product, category: "halfpc" } }).label, /외장 GPU 미포함/);
  const list = homeMarketPcs([{ ...a, product: { ...a.product, id: "lower-score" }, quality: { score: 3.8 } }, a,
    candidate("b", "Ryzen 9800X3D", "RTX 5080"), candidate("c", "Ryzen 7500F", "RTX 5060"),
    candidate("d", "Intel Core i5-14600KF", "GeForce RTX 5060"),
    { ...candidate("missing-components", "Ryzen 9700X", "RTX 5070 Ti"), recommendation: undefined },
    { ...candidate("missing-price", "Ryzen 7800X3D", "RX 9070 XT"), priceComparison: undefined },
    { ...candidate("partial-score", "Ryzen 9700X", "RTX 5080"), quality: { score: null, displayScore: 4 } },
    { ...candidate("stale", "Ryzen 7900X", "RTX 5080"), checkedToday: false },
    { ...candidate("power-unverified", "Ryzen 7600", "RTX 5070"), priceHold: "기본 파워 확인 필요" }], now);
  assert.deepEqual(list.map(row => row.product.id).sort(), ["a", "b", "c"]);
});

test("예산 결과는 배송 포함 금액으로 한정하고 이전 가격과 당일 게이밍 후보를 구분한다", () => {
  for (const raw of ["200만원", "200만", "2,000,000", "2000000원"]) assert.equal(parsePcBudget(raw), 2_000_000);
  for (const raw of ["", "-200만원", "200,00", "1e6", "900719925474099100만원"]) assert.equal(parsePcBudget(raw), null);
  const candidate = (id, gpu, total) => ({
    product: { id, category: "fullpc", name: "Ryzen 9600X " + gpu }, cpu: "Ryzen 9600X", gpu,
    total, checkedToday: true, offer: { availability: "in-stock", availabilityCheckedAt: at },
  });
  const entry = candidate("entry", "RTX 5060", 1799000);
  const faster = candidate("faster", "RTX 5070 Ti", 2000000);
  const historic = { ...candidate("historic", "RTX 5090", 1200000), checkedToday: false };
  const outside = candidate("outside", "RTX 5080", 2000001);
  const unknownShipping = candidate("shipping", "RTX 5080", null);
  const blocked = { ...candidate("blocked", "RTX 5080", 1800000), boardPurchaseHold: true };
  const result = marketPcsUnderBudget([entry, faster, historic, outside, unknownShipping, blocked], 2000000, now);
  assert.deepEqual(result.priced.map(row => row.product.id), ["entry", "faster", "historic", "blocked"]);
  assert.deepEqual(result.gaming.map(row => row.product.id), ["faster", "entry"]);
});

test("급수 분류는 RTX·RX 모델을 식별하고 복수 선택형 제목은 사용하지 않는다", () => {
  assert.equal(fullPcTier(fullPcGpuChip("서린 V100 7500F/5060/32G", true)), "entry");
  assert.equal(fullPcTier(fullPcGpuChip("AMD 9800X3D_RX9070_GRE 12GB")), "balanced");
  assert.equal(fullPcTier(fullPcGpuChip("GeForce RTX 5080 D7 16GB")), "high");
  assert.equal(fullPcTier(fullPcGpuChip("내장 그래픽 사용")), "office");
  assert.equal(fullPcTier(fullPcGpuChip("RTX 5060 / RTX 5080 선택")), "unknown");
  assert.equal(gpuModel("AMD 9800X3D RX9070 GRE 12GB +32GB +1TB 화이트", "fullpc"), "RX 9070 GRE");
  assert.equal(gpuModel("AMD RX9070_GRE 12GB", "fullpc"), "RX 9070 GRE 12GB");
  assert.equal(gpuModel("AMD RX9070 16GB", "fullpc"), "RX 9070 16GB");
  assert.equal(gpuModel("라이젠7 9700X RTX 5070 Ti 32GB RAM 1TB", "fullpc"), "RTX 5070 TI");
  assert.equal(gpuModel("라이젠7 9800X3D RTX 5080 SSD 32GB", "fullpc"), "RTX 5080");
  assert.equal(gpuModel("라이젠5 7500F RTX 5060 Ti 32GB RAM", "fullpc"), null);
  assert.equal(cpuModel("AMD Ryzen 5 5600T · RX 7600 8GB"), "Ryzen 5600T");
});

test("GPU 실측은 정확한 칩과 VRAM을 구분하고 복수 옵션 표기에는 적용하지 않는다", () => {
  assert.equal(fullPcGpuRasterBenchmark("GeForce RTX 5060 Ti 16GB")?.uhd, 40.2);
  assert.equal(fullPcGpuRasterBenchmark("GeForce RTX 5060 Ti 8GB")?.uhd, 28.1);
  assert.equal(fullPcGpuRasterBenchmark("GeForce RTX 5060 8G VENTUS 2X OC")?.uhd, 21.8);
  assert.equal(fullPcGpuRasterBenchmark("Radeon RX 9070 XT 16GB")?.uhd, 65.8);
  assert.equal(fullPcGpuRasterBenchmark("GeForce RTX 5060 Ti 8GB/16GB"), null);
  assert.equal(fullPcComparisonKey("AMD Ryzen 9800X3D", "RTX 5060 Ti 8GB/16GB", "Windows 미포함"), null);
});

test("완본체 추천은 인텔 14세대를 제외하고 실속형 우선 CPU를 식별한다", () => {
  for (const cpu of ["Intel Core i5-14600KF", "14400", "인텔 코어 i7-14700K", "Intel i9-14900KS"]) {
    assert.deepEqual(fullPcBestCpu(cpu, "게이밍 완본체"), { excluded: true, preferred: false });
  }
  assert.equal(fullPcBestCpu(undefined, "컴집 i5-14400F RTX 5060 Ti").excluded, true);
  for (const cpu of ["AMD Ryzen 5 9600X", "AMD 라이젠 5 7500F", "Core Ultra 5 250K Plus", "인텔 울트라5 250KF Plus"]) {
    assert.deepEqual(fullPcBestCpu(cpu, "게이밍 완본체"), { excluded: false, preferred: true });
  }
  for (const cpu of ["AMD Ryzen 7 9800X3D", "Intel Core i5-13400F"]) {
    assert.deepEqual(fullPcBestCpu(cpu, "게이밍 완본체"), { excluded: false, preferred: false });
  }
});

test("같은 CPU·GPU·VRAM·OS 안에서 배송 포함 가격 변동을 순위에 반영한다", () => {
  assert.equal(fullPcComparisonKey("AMD Ryzen 7 9800X3D", "ASUS PRIME RX 9070 XT 16GB", "Free DOS"),
    fullPcComparisonKey("AMD Ryzen 9800X3D", "SAPPHIRE RX9070XT OC 16GB", "Windows 미포함"));
  assert.notEqual(fullPcComparisonKey("AMD Ryzen 9800X3D", "RX 9070 XT 16GB", "Windows 11 Home DSP"),
    fullPcComparisonKey("AMD Ryzen 9800X3D", "RX 9070 XT 16GB", "Windows 미포함"));
  assert.equal(fullPcComparisonKey("AMD Ryzen 9800X3D", "RX 9070 XT", "Windows 미포함"), null);
  const a = { id: "better-parts", score: 90, total: 2000000 };
  const b = { id: "cheaper", score: 85, total: 1960000 };
  assert.equal(rankComparableFullPcs([a, b])[0].candidate.id, a.id);
  assert.equal(rankComparableFullPcs([a, { ...b, total: 1500000 }])[0].candidate.id, b.id);
  assert.equal(rankComparableFullPcs([b]).length, 0);
  assert.equal(fullPcPricePoints(1960000, 1960000), 40);
  assert.equal(fullPcPricePoints(2000000, 1960000), 39.2);
  assert.equal(rankComparableFullPcs([a, b], 1600000)[0].points, 86);
});

test("개별 견적은 8종 동일 모델·수량과 당일 배송비, 조립 및 동일 구매조건이 있어야 계산한다", () => {
  const review = structuredClone(fullPcReviews.find(row => row.productId === "reviewed-fullpc-11st-9423305936"));
  const source = "https://store.example/price";
  const parts = Object.fromEntries(Object.keys(PC_PARTS).map(slot => [slot, {
    model: review.parts[slot], quantity: review.quantities?.[slot] ?? 1,
    price: 100_000, shipping: 3_000, checkedAt: at, source,
  }]));
  const assembly = { ...review.purchaseTerms, price: 40_000, shipping: 6_000, checkedAt: at, source };
  review.costComparison = { parts, assembly };
  assert.equal(separatePcTotal(review, now), 970_000);
  const currentPartTotal = (slot, part) => slot === "ram" ? 180_000 : part.price * part.quantity + part.shipping;
  assert.equal(separatePcTotal(review, now, currentPartTotal), 947_000);
  assert.equal(separatePcTotal(review, now, (slot, part) => slot === "ram" ? undefined : currentPartTotal(slot, part)), null);
  assert.equal(separatePcTotal(review, now + 86_400_000, currentPartTotal), null);
  assert.equal(separatePcTotal(review, now + 86_400_000), null);
  assert.equal(separatePcTotal({ ...review, costComparison: { parts, assembly: { ...assembly, warranty: "조립 보증 없음" } } }, now), null);
  assert.equal(separatePcTotal({ ...review, costComparison: { parts, assembly: { ...assembly, os: "Windows 11 Home" } } }, now), null);
  parts.ram.quantity = 1;
  assert.equal(separatePcTotal(review, now), null);
  parts.ram.quantity = 2;
  parts.ram.model = "다른 브랜드의 DDR5-5600";
  assert.equal(separatePcTotal(review, now), null);
  parts.ram.model = review.parts.ram;
  parts.ram.shipping = null;
  assert.equal(separatePcTotal(review, now), null);
  delete parts.ram;
  assert.equal(separatePcTotal(review, now), null);
});
const target = { sourceId: "1234567", productId: "pc-a", kind: "fullpc", merchantUrl: compuzonePcUrl("1234567") };
const title = "[컴퓨존] 추천 조립PC";
function parts(label, name, id) {
  return `<tr><td><input name="upgrade_zone_default_product_list[]" data-list-div-name="${label}" value="${id}"></td>
  <td class="name"><a>${name}</a></td><td class="optionEa">1</td><td class="opt_sepa">기본</td></tr>`;
}
function listing(cooler = "3RSYS RC1900 ARGB 솔더링 블랙", price = 1050000) {
  return `<h2 class="tit_p_name">${title}</h2><input id="ProductNo" value="1234567">
  <div class="pd info_price"><div class="price_real"><div style="display:none">999000</div>${price}</div></div>
  <div class="pd delivery_price"><p class="txt">본체 5,000원 / 부품박스 2,500원 (1박스)</p></div>
  <input id="last_ea1" value="1"><input id="ly_last_ea1" value="1"><font id="end_price0">${price}</font>
  <span id="Ly_end_price0">${price}</span><a class="optionOpen">구매하기</a>
  <table>${parts("CPU", "AMD Ryzen 9800X3D", "1230001")}${parts("그래픽카드", "RTX 5060 Ti 예시 16GB", "1230002")}
  ${parts("메인보드", "B850 예시", "1230003")}${parts("메모리", "32GB", "1230004")}${parts("SSD", "1TB", "1230005")}
  ${parts("파워", "750W", "1230006")}${parts("쿨러", cooler, "1230007")}${parts("케이스", "예시 케이스", "1230008")}</table>`;
}

test("가격 변경은 가격만 갱신하고, 같은 URL의 부품 교체는 이전 평가를 무효화한다", () => {
  const original = parseCompuzonePc(listing(), target, at);
  assert.equal(original.gpu, "RTX 5060 TI 16GB");
  assert.equal(original.price, 1050000);
  assert.equal(parseCompuzonePc(listing().replace("본체 5,000원 / 부품박스 2,500원 (1박스)", "무료배송"), target, at).shipping, 0);
  assert.equal(pcPartReview("cooler", original.parts.cooler)?.score, 5);
  assert.equal(parseCompuzonePc(listing(undefined, 999000), target, at).configuration, original.configuration);
  const changed = parseCompuzonePc(listing("다른 쿨러"), target, at);
  assert.notEqual(changed.configuration, original.configuration);
  assert.equal(pcPartReview("cooler", changed.parts.cooler), null);
});

test("완본체 점수는 근거가 모두 있는 경우에 표시되며 현재 확인한 부품 목록과 일치해야 한다", () => {
  const row = fullPcSnapshot.rows.find(item => item.sourceId === "1388408");
  const review = matchFullPcObservation(row, fullPcReviews);
  assert.ok(review);
  assert.equal(scoreFullPcParts(review).score, 61);
  assert.equal(matchFullPcObservation({ ...row, price: row.price - 1000 }, fullPcReviews), review);
  assert.equal(matchFullPcObservation({ ...row, detailDigest: "다른 부품표" }, fullPcReviews), undefined);
  assert.equal(matchFullPcObservation({ ...row, state: "sold-out" }, fullPcReviews), undefined);
  const pending = { ...review, tested: { ...review.tested, psu: { ...review.tested.psu, results: [true, true, null] } } };
  assert.equal(scoreFullPcParts(pending).score, null);
  assert.deepEqual(scoreFullPcParts(pending).range, [61, 69]);
});

test("확인한 완본체마다 구성 평가가 연결되고 내장그래픽은 사무용 기준을 쓴다", () => {
  const passing = fullPcSnapshot.rows.map(row => matchFullPcObservation(row, fullPcReviews));
  assert.equal(passing.length, 16);
  assert.ok(passing.every(review => review && Object.values(review.parts).every(Boolean)));
  const office = passing.find(review => review.integratedOffice);
  assert.ok(office);
  const ram = scoreFullPcParts(office).slots.find(slot => slot.slot === "ram");
  assert.equal(ram.earned, 15);
  assert.equal(ram.criteria[0].label, "총 16GB 이상");
  const twoModuleKit = passing.find(review => review.productId === "compuzone-pc-1389996");
  assert.equal(scoreFullPcParts(twoModuleKit).slots.find(slot => slot.slot === "ram").earned, 15);
});

test("판매 종료, 가격 불일치와 다른 판매 상품은 순위에 들어가지 않는다", () => {
  const soldOut = parseCompuzonePc("<script>alert('현재 판매 중인 상품이 아닙니다.')</script>", target, at);
  assert.equal(soldOut.state, "sold-out");
  assert.equal(soldOut.price, null);
  assert.equal(parseCompuzonePc(listing().replace("1050000", "1049000"), target, at).price, null);
  assert.equal(parseCompuzonePc(listing(), { ...target, sourceId: "1234568" }, at).price, null);
  const anchor = '<a href="../product/product_detail.htm?ProductNo=1234567"><p class="name">[컴퓨존] 반본체 조립PC</p></a>';
  assert.equal(discoverCompuzonePcs(anchor + anchor).length, 1);
  assert.equal(discoverCompuzonePcs(anchor)[0].kind, "halfpc");
});

test("한국 자정과 VRAM·OS 차이가 랭킹을 분리하고, 근거를 갖춘 구성을 가격과 품질로 정렬한다", () => {
  const original = parseCompuzonePc(listing(), target, at);
  assert.equal(kstDay("2026-11-21T15:00:00Z"), "2026-11-22");
  const parts = Object.fromEntries(Object.keys(PC_SCORE_RULES).map(slot => [slot, slot + " exact"]));
  const a = { ...original, parts, os: "OS 미포함", warranty: "동일 보증 1년", detailDigest: "one" };
  const b = { ...a, sourceId: "2", configuration: "two", detailDigest: "two", price: 1150000 };
  const old = { ...a, sourceId: "3", checkedAt: "2026-11-21T14:59:59Z", price: 10000 };
  const different = { ...a, sourceId: "4", gpu: "RTX 5060 TI 8GB" };
  const windows = { ...a, sourceId: "5", os: "Windows 11 Home DSP" };
  const refs = [a, b].map(row => ({ configuration: row.configuration, detailDigest: row.detailDigest, slots: parts, compatible: true, issuesCleared: true }));
  const ratings = Object.entries(parts).map(([slot, name]) => ({ slot, name,
    criteria: Array.from({ length: 5 }, (_, i) => ({ label: String(i), met: true })),
    sources: [{ url: "https://example.test/lab", kind: "independent", checkedOn: "2026-11-22" }] }));
  const rows = [a, b, old, different, windows];
  assert.equal(rankDailyPcs(rows, now, refs)[0].ranked.length, 0);
  const group = rankDailyPcs(rows, now, refs, ratings).find(g => g.candidates.length === 2);
  assert.deepEqual(group?.ranked.map(item => item.row.sourceId), [a.sourceId, b.sourceId]);
  assert.deepEqual(group?.ranked.map(item => item.score), [100, 95]);
  assert.equal(rankDailyPcs([a, { ...b, detailDigest: "changed" }], now, refs, ratings)[0].ranked.length, 0);
  const incomplete = rankDailyPcs([a, b], now, refs, ratings, row => row.sourceId === b.sourceId ? 4 : null)[0];
  assert.equal(incomplete.candidates.length, 2);
  assert.deepEqual(incomplete.ranked, [], "보류된 구성을 제외하면 종합 순위를 낼 비교 대상이 부족합니다.");
  assert.equal(incomplete.qualityLeader, null);
});

const { assessMarketplaceFullPc, assessPartialFullPc, configurationScoreText, marketplacePartProfiles } = await import("../../src/lib/marketplacePcQuality.ts");
const { ratePrebuiltPart } = await import("../../src/lib/prebuiltPartRating.ts");

test("완본체는 CPU와 내장 그래픽을 제외하고 미확인 부품이 있으면 구성 평균을 보류한다", () => {
  const review = fullPcReviews.find(row => row.parts.storage === "FASTRO MS200 M.2 NVMe 1TB");
  const result = assessMarketplaceFullPc(review);
  const points = Object.fromEntries(result.slots.map(s => [s.slot, s.points]));
  assert.deepEqual(points, {cpu:null, gpu:2.5, board:3.6, ram:null, storage:4.8, psu:3.6, cooler:3.5, case:4.2});
  assert.equal(result.rated, 6);
  assert.equal(result.eligible, 7);
  assert.equal(result.displayScore, null);
  assert.equal(result.score, null);
  assert.match(configurationScoreText(result), /평가 보류.*6\/7종/);
  const ram = marketplacePartProfiles.find(row => row.slot === "ram" && row.rating?.ramDie?.[0] === "samsung").names[0];
  const complete = assessMarketplaceFullPc({ ...review, parts: { ...review.parts, ram } });
  assert.equal(complete.rated, 7);
  assert.equal(complete.displayScore, 3.5);
  assert.ok(Math.abs(complete.score - 24.8/7) < 0.001);
  assert.match(configurationScoreText(complete), /3\.5\/5점.*7\/7종/);
  const conflicted = assessMarketplaceFullPc({ ...review, parts: { ...review.parts, ram }, configurationConflict: "상이한 출고표" });
  assert.equal(conflicted.rated, 0);
  assert.equal(conflicted.displayScore, null);
  assert.equal(conflicted.score, null);
  assert.ok(conflicted.slots.every(part => part.points === null && part.lines.length === 0));
  assert.match(configurationScoreText(conflicted, "상이한 출고표"), /평가 보류.*불일치/);
  for (const board of ["ASUS TUF GAMING B850M-PLUS II", "[MSI] MAG B850M 박격포 맥스 WIFI7 (AMD B850/M-ATX)"]) {
    const actual = assessMarketplaceFullPc({...review, parts:{...review.parts, board}});
    assert.equal(actual.slots.find(s => s.slot === "board").points, 4.2);
  }
  const issueGpu = "GIGABYTE Radeon RX 9070 XT GAMING OC D6 16GB";
  const gpu = assessMarketplaceFullPc({...review, parts:{...review.parts, gpu:issueGpu}}).slots.find(s => s.slot === "gpu");
  assert.equal(gpu.points, 3.5);
  assert.equal(gpu.lines.filter(line => line.amount < 0).length, 1);
  assert.equal(assessMarketplaceFullPc(fullPcReviews.find(row => row.integratedOffice)).eligible, 6);
  for (const r of fullPcReviews) {
    const assessment = assessMarketplaceFullPc(r);
    assert.equal(assessment.slots.find(s => s.slot === "cpu").points, null);
    if (r.configurationConflict || assessment.rated !== assessment.eligible) {
      assert.equal(assessment.score, null);
      assert.equal(assessment.displayScore, null);
      assert.doesNotMatch(configurationScoreText(assessment, r.configurationConflict), /\/5점/);
    }
    assessment.slots.forEach(s => assert.ok(s.points === null || s.points >= 2 && s.points <= 5));
  }
});

test("RAM 다이·보증과 GPU 이슈 가감 및 중복 제거·하한", () => {
  const review = fullPcReviews[0], url = review.partsUrl;
  const ram = (die, warranty) => ratePrebuiltPart(review, "ram", { facts:{}, rating:{
    ramDie:die && [die,url], warranty:warranty && [warranty,url] } }).points;
  assert.equal(ram("hynix-single-sided","lifetime"), 4.8);
  assert.equal(ram("micron","lifetime"), 4.1);
  assert.equal(ram("samsung",5), 3);
  assert.equal(ram("samsung",3), 2.8);
  assert.equal(ram("samsung",1.5), 2.6);
  assert.equal(ram(null,"lifetime"), null);
  const issue = (id, applies = "model") => ({id, applies, text:id, source:url});
  const gpu = (grade, issues) => ratePrebuiltPart(review,"gpu",{facts:{}, gpuCardGrade:grade, rating:{gpuIssues:issues}}).points;
  assert.equal(gpu("상급",[]),5);
  assert.equal(gpu("중급",[issue("팬"),issue("팬"),issue("초기 생산분","batch-unconfirmed")]),3.5);
  assert.equal(gpu("하급",[issue("팬"),issue("방열판")]),2);
});

test("판매처 부품표만 있는 완본체는 확인된 부품만 채점하고 부분 평균을 표시하지 않는다", () => {
  const result = assessPartialFullPc({
    psu: "Cooler Master MWE GOLD 850 V3 ATX 3.1",
    ram: "LEXAR DDR5-5600 32GB (16GB×2)",
    gpu: "ASRock Radeon RX 9070 Challenger 16GB",
  }, "https://example.test/parts");
  const slots = Object.fromEntries(result.slots.map(slot => [slot.slot, slot]));
  assert.equal(result.score, null);
  assert.equal(result.displayScore, null);
  assert.equal(result.rated, 2);
  assert.equal(slots.cpu.points, null);
  assert.equal(slots.case.points, null);
  assert.equal(slots.gpu.points, 2.5);
  assert.equal(slots.psu.points, 4.3);
  assert.equal(slots.ram.points, null);
  assert.equal(slots.ram.lines.length, 0);
  assert.match(slots.ram.facts.find(fact => fact.label === "A/S").evidence[0], /제한적 평생 보증/);
  const office = assessPartialFullPc({gpu:"내장 그래픽", psu:"CORSAIR CX750 80 PLUS Bronze"}, "https://example.test/parts");
  assert.equal(office.rated, 1);
  assert.equal(office.eligible, 6);
  assert.equal(office.displayScore, null);
  assert.equal(office.slots.find(slot => slot.slot === "psu").points, 3.4);
  const reviewed = fullPcReviews.find(row => row.productId === "compuzone-pc-1388409");
  const tableOnly = assessPartialFullPc({ ...reviewed.parts, psu: "Cooler Master MWE GOLD 850 V3 ATX 3.1" }, reviewed.partsUrl);
  assert.equal(tableOnly.rated, tableOnly.eligible);
  assert.equal(tableOnly.displayScore, null);
  assert.equal(tableOnly.score, null);
  assert.match(configurationScoreText(tableOnly), /평가 보류.*출고 구성 확인 필요/);
});

test("RAM 다이 추정은 같은 모델의 근거가 있을 때만 설명하고 채점에 사용하지 않는다", () => {
  const fit = fullPcReviews.find(r => r.productId === "reviewed-fullpc-11st-8675734943");
  const ram = review => assessMarketplaceFullPc(review).slots.find(s => s.slot === "ram");
  assert.equal(ram(fit).points, null);
  assert.deepEqual(ram(fit).lines, []);
  assert.equal(assessMarketplaceFullPc(fit).score, null);
  assert.equal(ram(fit).ramDieEstimate.chip, "SK하이닉스 계열");
  const cras = fullPcReviews.find(r => r.productId === "compuzone-pc-1389996");
  assert.equal(ram(cras).ramDieEstimate.chip, "SK하이닉스 A다이");
  assert.equal(ram(cras).points, null);
  assert.equal(ram(fullPcReviews.find(r => r.productId === "compuzone-pc-1391636")).points, null);
  for (const unknown of [{...fit, configurationConflict:"출고 모델 가변"}, {...fit, parts:{...fit.parts, ram:"DDR5-6000 CL28 32GB"}}]) {
    assert.equal(ram(unknown).points, null);
    assert.equal(ram(unknown).ramDieEstimate, undefined);
  }
  const rated = ratePrebuiltPart(fit, "ram", {facts:{}, rating:{
    ramDie:["hynix-single-sided", fit.partsUrl], ramDieEstimate:ram(cras).ramDieEstimate,
    warranty:["lifetime", fit.partsUrl],
  }});
  assert.equal(rated.points, 4.8);
  assert.equal(rated.ramDieEstimate, undefined);
});
