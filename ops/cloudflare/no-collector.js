// Only bundled into the Worker. Node and Vercel keep the real collector.
export function collectDailyPc() {
  throw new Error("Daily PC collection is disabled on Workers");
}
