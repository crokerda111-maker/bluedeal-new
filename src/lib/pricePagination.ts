import type { SearchQuery } from "./productFilters";

export function priceRecordPage<T extends { id: string }>(items: readonly T[], query: SearchQuery, size = 12) {
  const target = typeof query.offer === "string" ? items.findIndex(item => item.id === query.offer) : -1;
  const raw = typeof query.recordPage === "string" ? query.recordPage : "1";
  const requested = /^\d{1,6}$/.test(raw) ? Math.max(1, Number(raw)) : 1;
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(totalPages, target >= 0 ? Math.floor(target / size) + 1 : requested);
  return { page, totalPages, items: items.slice((page - 1) * size, page * size) };
}

export function pageQueryHref(path: string, query: SearchQuery, key: string, page: number, hash: string) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) if (typeof value === "string" && value && name !== key && name !== "offer") params.set(name, value);
  if (page > 1) params.set(key, String(page));
  return `${path}${params.size ? "?" + params : ""}#${hash}`;
}

export function listingPriceHref(href: string) {
  if (!href.startsWith("/prices/")) return href;
  const [base, anchor] = href.split("#");
  return anchor ? `${base}${base.includes("?") ? "&" : "?"}offer=${encodeURIComponent(anchor)}#${anchor}` : href;
}
