import { createHash } from "node:crypto";
import data from "../content/products/catalog.json";
import reviewedFullPcs from "../content/products/reviewedFullPcs.json";
import type { CatalogProduct } from "./productCatalog";
import { summarizeCatalog } from "./productCatalog";

const generatedIds = new Set(data.products.map(product => product.id));
const additionalProducts = (reviewedFullPcs as CatalogProduct[]).filter(product => !generatedIds.has(product.id));
export const CATALOG_PRODUCTS: CatalogProduct[] = [...data.products as CatalogProduct[], ...additionalProducts];
export const CATALOG_HASH = additionalProducts.length
  ? createHash("sha256").update(JSON.stringify(CATALOG_PRODUCTS)).digest("hex")
  : data.catalogHash;
export const CATALOG_SUMMARY = summarizeCatalog(CATALOG_PRODUCTS);
export const CATALOG_BRANDS = [...new Set(CATALOG_PRODUCTS.map(product => product.brand))].sort((a, b) => a.localeCompare(b));
const byId = new Map(CATALOG_PRODUCTS.map(product => [product.id, product]));
export function getCatalogProduct(id: string) { return byId.get(id); }
