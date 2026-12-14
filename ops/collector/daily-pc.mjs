// Node 24. Run once at 10:00 KST with --run. --check only loads the server code.
import { randomBytes } from "node:crypto";
import { registerHooks } from "node:module";
import { extname } from "node:path";

function configured() {
  // Match kvRest's precedence but never mix a URL and a token from different pairs.
  const { KV_REST_API_URL, KV_REST_API_TOKEN, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = process.env;
  const [url, token] = KV_REST_API_URL || KV_REST_API_TOKEN
    ? [KV_REST_API_URL, KV_REST_API_TOKEN]
    : [UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN];
  if (!token?.trim() || !URL.canParse(url)) return false;
  const endpoint = new URL(url);
  return endpoint.protocol === "https:" && !endpoint.username && !endpoint.password &&
    !endpoint.search && !endpoint.hash && endpoint.pathname === "/";
}

async function loadHandler() {
  // Resolve Next's server-only marker, extensionless TS and JSON only inside src.
  const source = new URL("../../src/", import.meta.url).href;
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (!context.parentURL?.startsWith(source)) return next(specifier, context);
      if (specifier === "server-only") return { url: "data:text/javascript,export%20{}", shortCircuit: true };
      if (specifier.startsWith(".")) {
        if (!extname(specifier)) return next(specifier + ".ts", context);
        if (specifier.endsWith(".json")) return { ...next(specifier, context), importAttributes: { type: "json" } };
      }
      return next(specifier, context);
    },
  });
  try {
    const { GET } = await import("../../src/app/api/internal/daily-pc/route.ts");
    if (typeof GET !== "function") throw new Error("Missing daily PC handler");
    return GET;
  } finally {
    hooks.deregister();
  }
}

async function main() {
  const mode = process.argv[2];
  if (process.argv.length !== 3 || !["--check", "--run"].includes(mode)) {
    console.error("Usage: node ops/collector/daily-pc.mjs --check | --run");
    return 2;
  }
  if (mode === "--run" && !configured()) {
    console.error("DAILY_PC_KV_CONFIG_REQUIRED");
    return 2;
  }
  const get = await loadHandler();
  if (mode === "--check") {
    console.log("DAILY_PC_HANDLER_READY");
    return 0;
  }
  // In-process call only. Keep the route's KST day check, Redis lease and TTLs.
  const nonce = randomBytes(32).toString("hex");
  process.env.CRON_SECRET = nonce;
  try {
    const response = await get(new Request("https://localhost/api/internal/daily-pc", {
      headers: { authorization: "Bearer " + nonce },
    }));
    const { state, day, planned, checked, observed } = await response.json();
    console.log(JSON.stringify({ state, day, planned, checked, observed }));
    return response.ok && ["complete", "already-observed", "running"].includes(state) ? 0 : 1;
  } finally {
    delete process.env.CRON_SECRET;
  }
}

try {
  process.exitCode = await main();
} catch {
  // Never include credentials or request contents in scheduler output.
  console.error("DAILY_PC_EXECUTION_FAILED");
  process.exitCode = 1;
}
