import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { catalogProducts, assessComponentQuality } from "../catalog/detail-catalog.mjs";

const hooks = registerHooks({ resolve(name, ctx, next) {
  return next(name.startsWith("./") && !name.endsWith(".ts") ? name + ".ts" : name, ctx);
}});
const { fitScore, profiles, gpuTest, gameTest, currentTotal, pricePerformance } = await import("../../src/lib/componentScores.ts");
hooks.deregister();
const products = catalogProducts();

test("all component profiles total ten and missing evidence remains an interval", () => {
  const kinds = new Set();
  for (const p of products) {
    const q = assessComponentQuality(p);
    for (const profile of Object.keys(profiles)) {
      const result = fitScore(p, q, profile);
      if (!q?.exact) { assert.equal(result, null); continue; }
      kinds.add(p.category);
      assert.equal(result.rows.reduce((n, r) => n + r.weight, 0), 10);
      assert.ok(0 <= result.min && result.min <= result.max && result.max <= 10);
      assert.equal(result.score === null, result.known < 10);
      if (p.category === "motherboard") assert.equal(result.rows[0].weight, 0);
    }
  }
  assert.equal(kinds.size, 9);
});
test("confirmed fail is distinct from missing proof and profile changes do not change performance", () => {
  const p = { category: "gpu" };
  const check = met => ({ exact: true, criteria: met.map(met => ({ met })) });
  assert.equal(fitScore(p, check(Array(5).fill(false)), "gaming").score, 0);
  const q = check([true, null, true, false, true]);
  const score = fitScore(p, q, "gaming");
  assert.deepEqual([score.min, score.max, score.known, score.score], [4, 9, 5, null]);
  assert.notEqual(fitScore(p, q, "daily").min, score.min);
  assert.equal(fitScore(p, check([true]), "gaming"), null);
});
test("CPU variants and GPU memory, chip and resolution must match the reference test", () => {
  assert.equal(gpuTest("RX 9070 16GB", "qhd").value, "104 fps");
  assert.equal(gpuTest("RX 9070 XT 16GB", "uhd").value, "65.8 fps");
  assert.equal(gpuTest("RTX 5060 Ti 8GB", "uhd").value, "28.1 fps");
  assert.equal(gpuTest("RTX 5060 Ti 16GB", "uhd").value, "40.2 fps");
  assert.equal(gpuTest("RTX 5060 Ti", "uhd"), null);
  const cpu = products.find(p => p.category === "cpu" && p.name.includes("9800X3D"));
  assert.equal(gameTest(cpu, "qhd").ratio, 0.97);
  assert.equal(gameTest({ ...cpu, name: "Intel Core i5-14600KF" }, "qhd"), null);
  const gpu = products.find(p => p.category === "gpu" && p.name.includes("RTX 5080"));
  assert.equal(gameTest(gpu, "qhd").value, "128.3 fps");
  assert.equal(gameTest({ ...gpu, name: "RTX 5090 32GB" }, "qhd"), null);
  assert.equal(gameTest({ ...gpu, facts: [...gpu.facts, {key:"capacity",value:"8"}] }, "qhd"), null);
});
test("value requires current stock and price plus shipping and ignores conditional discounts", () => {
  const now = Date.parse("2026-12-30T00:00:00Z");
  const offer = { price: 700000, shippingFee: 3000, checkedAt: new Date(now).toISOString(),
    availability: "in-stock", availabilityCheckedAt: new Date(now).toISOString(), couponPrice: 100 };
  for (const bad of [{price:0}, {shippingFee:null}, {shippingFee:-1}, {availability:"unknown"}, {availability:"out-of-stock"},
    {condition:"refurbished"}, {checkedAt:new Date(now+1).toISOString()}, {availabilityCheckedAt:new Date(now-86400001).toISOString()}]) {
    assert.equal(currentTotal([{...offer,...bad}], now), null);
  }
  assert.equal(currentTotal([offer, {...offer, price: 750000}], now).total, 703000);
  assert.equal(pricePerformance(0.9, 300000), 3);
  assert.equal(pricePerformance(0.9, 0), null);
});
