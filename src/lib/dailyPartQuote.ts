import { normalizeOutboundUrl } from "./affiliate";
import { isPcToday } from "./dailyPc";
import type { PriceItem } from "./mockPrices";
import { priceBenefits, type PriceBenefitFields } from "./priceBenefits";

export type PartOffer = {
  model: string;
  quantity: number;
  price: number | null;
  shipping: number | null;
  checkedAt: string;
  availabilityCheckedAt: string;
  availability: PriceItem["availability"];
  benefits?: PriceBenefitFields;
  // For orders checked at this exact quantity, these amounts cover all units before shipping.
  orderBenefits?: PriceBenefitFields;
  source: string;
  goCode?: string;
};

export function partOfferSource(raw: string) {
  const url = normalizeOutboundUrl(raw);
  if (url) return url;
  // Hi-Mart is used for verified retail quotes. Keep this out of the affiliate redirect allowlist.
  return /^https:\/\/www\.e-himart\.co\.kr\/app\/goods\/goodsDetail\?goodsNo=\d{10}$/.test(raw) ? raw : null;
}

function compareObservation(a: PartOffer, b: PartOffer) {
  return Date.parse(b.availabilityCheckedAt) - Date.parse(a.availabilityCheckedAt) ||
    Number(b.availability !== "in-stock") - Number(a.availability !== "in-stock") ||
    Date.parse(b.checkedAt) - Date.parse(a.checkedAt);
}

function deliveredPartQuote(offer: PartOffer, quantity: number, now: number) {
  const { price, shipping, availability, checkedAt, availabilityCheckedAt } = offer;
  if (availability !== "in-stock" || offer.quantity !== quantity || !isPcToday(checkedAt, now) ||
      !isPcToday(availabilityCheckedAt, now) || price === null || !Number.isSafeInteger(price) || price <= 0 ||
      shipping === null || !Number.isSafeInteger(shipping) || shipping < 0) return [];
  const total = price * quantity + shipping;
  return Number.isSafeInteger(total) ? [{ ...offer, price, shipping, total }] : [];
}

export function chooseDailyPartQuote(offers: readonly PartOffer[], quantity: number, now: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return undefined;
  const newestByListing = new Map<string, PartOffer>();
  for (const offer of [...offers].sort(compareObservation)) {
    const key = partOfferSource(offer.source);
    if (!key || !isPcToday(offer.availabilityCheckedAt, now) || Date.parse(offer.checkedAt) > now) continue;
    if (offer.availability === "in-stock" && offer.quantity !== quantity) continue;
    if (!newestByListing.has(key)) newestByListing.set(key, offer);
  }
  const liveQuotes = [...newestByListing.values()].flatMap(offer => deliveredPartQuote(offer, quantity, now))
    .sort((a, b) => a.total - b.total || Date.parse(b.checkedAt) - Date.parse(a.checkedAt));
  const base = liveQuotes[0];
  if (!base) return undefined;
  // Unit quotes cannot be applied to an order of two or more without verifying the order conditions.
  const promotions = liveQuotes.flatMap(offer =>
    priceBenefits(offer.orderBenefits ?? (quantity === 1 ? offer.benefits : undefined) ?? {}, now).filter(benefit =>
      benefit.state === "observed" && Number.isSafeInteger(benefit.amount) && benefit.amount > 0 &&
      benefit.amount < offer.total - offer.shipping
    ).map(benefit => ({
      ...benefit, total: benefit.amount + offer.shipping, shipping: offer.shipping,
      source: offer.source, goCode: offer.goCode, checkedAt: offer.checkedAt,
    }))
  );
  const automatic = promotions.filter(benefit => benefit.automatic).sort((a, b) => a.total - b.total)[0];
  const ordinary = automatic && automatic.total < base.total ? automatic : base;
  const discounts = (["instant", "coupon", "card"] as const).flatMap(kind => {
    const lowest = promotions.filter(benefit => benefit.kind === kind && !benefit.automatic)
      .sort((a, b) => a.total - b.total)[0];
    return lowest ? [lowest] : [];
  });
  return { ...base, ordinary, discounts };
}

/** Show one observed discount at a time when cross-order limits are unknown. */
export function bestSinglePartDiscount(parts: readonly Pick<NonNullable<ReturnType<typeof chooseDailyPartQuote>>, "model" | "ordinary" | "discounts">[]) {
  return parts.flatMap(part => part.discounts.map(discount => ({
    ...discount, model: part.model, saved: part.ordinary.total - discount.total,
  }))).filter(discount => discount.saved > 0).sort((a, b) => b.saved - a.saved)[0];
}
