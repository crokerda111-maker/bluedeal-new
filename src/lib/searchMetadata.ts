export function listingSearchMetadata(path: string, query: Record<string, string | string[] | undefined>, maxPage = 100000) {
  const active = Object.entries(query).filter(([key, value]) => {
    const values = Array.isArray(value) ? value : [value ?? ""];
    return values.some(item => item.trim() && !(key === "sort" && item === "total-asc"));
  });
  const filtered = active.some(([key]) => key !== "page") || Array.isArray(query.page);
  const raw = typeof query.page === "string" ? query.page : "1";
  const page = /^\d{1,6}$/.test(raw) ? Math.min(Math.max(1, maxPage), Math.max(1, Number(raw))) : 1;
  return { filtered, page, canonical: filtered || page === 1 ? path : `${path}?page=${page}` };
}

export function publicContentSummary(content: string, fallback: string) {
  const text = content.replace(/https?:\/\/\S+/g, "").replace(/[#*_`>|]/g, "").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 155) : fallback;
}
