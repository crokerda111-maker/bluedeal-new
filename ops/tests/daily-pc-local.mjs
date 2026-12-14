import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../collector/daily-pc.mjs", import.meta.url));
const kv = { KV_REST_API_URL: "https://kv.invalid", KV_REST_API_TOKEN: "fixture-token" };
const upstash = { UPSTASH_REDIS_REST_URL: kv.KV_REST_API_URL, UPSTASH_REDIS_REST_TOKEN: kv.KV_REST_API_TOKEN };

// Preload before importing the real route. No calls are forwarded to the network.
function fixture() {
  const events = [];
  process.on("exit", () => console.log(JSON.stringify(events)));
  globalThis.fetch = async (url, init) => {
    if (url === "https://kv.invalid/" && init.headers.Authorization === "Bearer fixture-token") {
      const [command, key, value, ...options] = JSON.parse(init.body);
      if (key.startsWith("bluedeal:market-fullpc:ranks:")) return Response.json({ result: "OK" });
      if (command === "GET") {
        events.push("read");
        const snapshot = { day: key.split(":").at(-1), rows: [] };
        return Response.json({ result: process.env.FIXTURE === "exists" ? JSON.stringify(snapshot) : null });
      }
      if (command === "SET" && key.endsWith(":collect")) {
        events.push(["lease", value, ...options]);
        return Response.json({ result: process.env.FIXTURE === "busy" ? null : "OK" });
      }
      if (command === "SET") {
        events.push(["saved", JSON.parse(value).sourceState, ...options]);
        return Response.json({ result: "OK" });
      }
    }
    if (url.startsWith("https://www.compuzone.co.kr/") && !init.headers.Authorization) {
      const complete = process.env.FIXTURE === "complete";
      if (url.endsWith("/robots.txt")) {
        events.push("robots");
        return new Response(complete ? "User-agent: *\nAllow: /\n" : "User-agent: *\nDisallow: /\n");
      }
      if (complete) {
        const listing = url.includes("Allassembled.htm");
        events.push(listing ? "list" : "detail");
        const html = listing ? '<a href="/product/product_detail.htm?ProductNo=1234567"><p class="name">[컴퓨존] 조립PC</p></a>'
          : "현재 판매 중인 상품이 아닙니다";
        return new Response(html, { headers: { "Content-Type": "text/html" } });
      }
    }
    events.push("unexpected");
    throw new Error("Network disabled");
  };
}

function run(mode, variables = {}) {
  const mock = "data:text/javascript," + encodeURIComponent("(" + fixture.toString() + ")()");
  const result = spawnSync(process.execPath, ["--import", mock, script, mode], {
    env: { SystemRoot: process.env.SystemRoot, ...variables }, encoding: "utf8", timeout: 20000,
  });
  assert.ifError(result.error);
  assert.doesNotMatch(result.stdout + result.stderr, /fixture-token|kv\.invalid|Bearer /);
  const lines = result.stdout.trim().split(/\r?\n/);
  return { code: result.status, events: JSON.parse(lines.pop()), output: lines.join("") };
}

test("check only loads the route, run rejects missing, mixed or insecure KV configuration", () => {
  assert.deepEqual(run("--check"), { code: 0, events: [], output: "DAILY_PC_HANDLER_READY" });
  for (const vars of [{}, { KV_REST_API_TOKEN: kv.KV_REST_API_TOKEN, ...upstash }, { ...kv, KV_REST_API_URL: "http://kv.invalid" }]) {
    assert.deepEqual(run("--run", vars), { code: 2, events: [], output: "" });
  }
});

test("the Redis snapshot and lease prevent a second crawl", () => {
  const existing = run("--run", { ...upstash, FIXTURE: "exists" });
  assert.equal(existing.code, 0);
  assert.equal(JSON.parse(existing.output).state, "already-observed");
  assert.deepEqual(existing.events, ["read"]);
  const busy = run("--run", { ...kv, FIXTURE: "busy" });
  assert.equal(busy.code, 0);
  assert.equal(JSON.parse(busy.output).state, "running");
  assert.deepEqual(busy.events, ["read", ["lease", "running", "NX", "EX", 310]]);
});

test("the route respects robots.txt and reports stopped collections to the scheduler", () => {
  const stopped = run("--run", kv);
  assert.equal(stopped.code, 1);
  assert.equal(JSON.parse(stopped.output).state, "stopped");
  assert.deepEqual(stopped.events, ["read", ["lease", "running", "NX", "EX", 310],
    "robots", ["saved", "stopped", "EX", 45 * 86400]]);
});

test("the PC collector can store a complete day without contacting the website", () => {
  const complete = run("--run", { ...kv, FIXTURE: "complete" });
  assert.equal(complete.code, 0);
  const result = JSON.parse(complete.output);
  assert.equal(result.state, "complete");
  assert.equal(result.checked, 1);
  assert.deepEqual(complete.events, ["read", ["lease", "running", "NX", "EX", 310],
    "robots", "list", "detail", ["saved", "complete", "EX", 45 * 86400]]);
});
