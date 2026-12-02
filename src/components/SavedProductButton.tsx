"use client";

import { useState, useSyncExternalStore } from "react";
import { readSavedProducts, SAVED_PRODUCTS_KEY, toggleSavedProduct } from "../lib/savedProducts";

const eventName = "bluedeal-saved-products";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(eventName, callback); };
}
function snapshot() { try { return window.localStorage.getItem(SAVED_PRODUCTS_KEY) ?? "[]"; } catch { return "[]"; } }
const serverSnapshot = () => "[]";

export function useSavedProductIds() {
  return readSavedProducts(useSyncExternalStore(subscribe, snapshot, serverSnapshot));
}

export default function SavedProductButton({ productId }: { productId: string }) {
  const ids = useSavedProductIds();
  const saved = ids.includes(productId);
  const [error, setError] = useState("");
  function toggle() {
    try {
      const current = readSavedProducts(snapshot());
      window.localStorage.setItem(SAVED_PRODUCTS_KEY, JSON.stringify(toggleSavedProduct(current, productId)));
      window.dispatchEvent(new Event(eventName));
      setError("");
    } catch { setError("이 브라우저에 저장하지 못했습니다. 저장소 설정을 확인해 주세요."); }
  }
  return <span className="inline-flex flex-col"><button type="button" aria-pressed={saved} onClick={toggle} className="min-h-11 rounded-xl border border-cyan-200/40 px-4 py-3 text-sm text-cyan-100 hover:bg-cyan-200/10 focus-visible:outline-2 focus-visible:outline-cyan-200">{saved ? "관심 상품 저장됨 · 해제" : "관심 상품에 저장"}</button>{error ? <span role="status" className="mt-2 text-sm text-amber-100">{error}</span> : null}</span>;
}
