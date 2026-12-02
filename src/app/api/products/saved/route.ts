import { CATALOG_PRODUCTS } from "../../../../lib/catalogData";
import { readSavedProducts } from "../../../../lib/savedProducts";

export function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("ids") ?? "";
  if (raw.length > 4000) return Response.json({ error: "상품 목록이 너무 깁니다." }, { status: 400 });
  const ids = readSavedProducts(JSON.stringify(raw.split(",")));
  const byId = new Map(CATALOG_PRODUCTS.map(product => [product.id, product]));
  const products = ids.flatMap(id => { const product = byId.get(id); return product ? [{ id, name: product.name, category: product.category, description: product.description }] : []; });
  return Response.json({ products }, { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });
}
