import type { CatalogProduct } from "./productCatalog";

export function mergeCatalogProducts(generated: readonly CatalogProduct[], reviewed: readonly CatalogProduct[]): CatalogProduct[] {
  const ids = new Set(generated.map(product => product.id));
  return [...generated, ...reviewed.filter(product => !ids.has(product.id))];
}
