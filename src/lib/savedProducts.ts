export const SAVED_PRODUCTS_KEY = "bluedeal:saved-products:v1";
export const MAX_SAVED_PRODUCTS = 30;
export function readSavedProducts(raw: string): string[] {
  try {
    const values: unknown = JSON.parse(raw);
    return Array.isArray(values) ? [...new Set(values.filter((value): value is string => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value)))].slice(0, MAX_SAVED_PRODUCTS) : [];
  } catch { return []; }
}
export function toggleSavedProduct(ids: readonly string[], id: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return [...ids];
  return ids.includes(id) ? ids.filter(value => value !== id) : [id, ...ids].slice(0, MAX_SAVED_PRODUCTS);
}
