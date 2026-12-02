"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SavedProductButton, { useSavedProductIds } from "../../components/SavedProductButton";
import { productCategoryLabel, type ProductCategory } from "../../lib/productCatalog";

type SavedProduct = { id: string; name: string; category: ProductCategory; description: string };
export default function SavedProductsClient() {
  const key = useSavedProductIds().join(",");
  const [result, setResult] = useState<{ key: string; products: SavedProduct[]; error?: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch(`/api/products/saved?ids=${encodeURIComponent(key)}`, { signal: controller.signal, cache: "no-store" })
      .then(response => { if (!response.ok) throw new Error("Unavailable"); return response.json(); })
      .then(data => { if (!controller.signal.aborted) setResult({ key, products: data.products }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, products: [], error: true }); });
    return () => controller.abort();
  }, [key, attempt]);
  if (!key) return <div className="bd-surface-md space-y-4 p-6 text-base leading-7"><p>저장한 상품이 없습니다. 상품 상세의 ‘관심 상품에 저장’을 눌러 비교할 후보를 모아보세요.</p><Link href="/prices" className="inline-flex min-h-11 items-center text-cyan-200 underline">상품 둘러보기</Link></div>;
  if (result?.key !== key) return <p role="status" className="bd-surface-md p-6">저장한 상품을 확인하고 있습니다.</p>;
  if (result.error) return <div role="status" className="bd-surface-md p-6"><p>상품을 불러오지 못했습니다.</p><button type="button" onClick={() => setAttempt(value => value + 1)} className="mt-3 min-h-11 text-cyan-200 underline">다시 불러오기</button></div>;
  return <div className="grid gap-4 sm:grid-cols-2">{result.products.map(product => <article key={product.id} className="bd-surface-md space-y-4 p-5"><p className="text-sm text-cyan-200">{productCategoryLabel(product.category)}</p><h2 className="text-lg font-semibold"><Link href={`/products/${product.id}`} className="underline underline-offset-4">{product.name}</Link></h2><p className="text-sm leading-7 text-white/80">{product.description}</p><SavedProductButton productId={product.id} /></article>)}{!result.products.length ? <p className="bd-surface-md p-5">저장한 상품의 현재 등록 정보를 찾지 못했습니다. 상품 목록에서 다른 후보를 확인해 주세요.</p> : null}</div>;
}
