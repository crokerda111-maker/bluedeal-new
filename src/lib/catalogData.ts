import { createHash } from "node:crypto";
import data from "../content/products/catalog.json";
import reviewedFullPcs from "../content/products/reviewedFullPcs.json";
import growthReview from "../content/products/growth-reviewed.json";
import type { CatalogProduct } from "./productCatalog";
import { summarizeCatalog } from "./productCatalog";
import { mergeCatalogProducts } from "./catalogMerge";
import { enrichCatalogProducts } from "./catalogEnrichment";

export const CATALOG_PRODUCTS = enrichCatalogProducts(mergeCatalogProducts(data.products as CatalogProduct[], reviewedFullPcs as CatalogProduct[]), growthReview);
// Only the catalog status endpoint needs the hash of the complete build.
let catalogHash: string | undefined;
export function getCatalogHash() {
  return catalogHash ??= createHash("sha256").update(JSON.stringify(CATALOG_PRODUCTS)).digest("hex");
}
export const CATALOG_SUMMARY = summarizeCatalog(CATALOG_PRODUCTS);
export const CATALOG_BRANDS = [...new Set(CATALOG_PRODUCTS.map(product => product.brand))].sort((a, b) => a.localeCompare(b));
const byId = new Map(CATALOG_PRODUCTS.map(product => [product.id, product]));
export function getCatalogProduct(id: string) { return byId.get(id); }
