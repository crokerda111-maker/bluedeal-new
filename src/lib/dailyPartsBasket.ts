import reviews from "../content/fullPcReviews.json";
import { CATALOG_PRODUCTS } from "./catalogData";
import { PC_PARTS, type PcSlot } from "./dailyPc";
import { chooseDailyPartQuote, type PartOffer } from "./dailyPartQuote";
import type { FullPcReview } from "./fullPcReview";
import { getLocalPrices } from "./localPrices";
import { OUTBOUND_LINKS } from "./outbound";
import type { PriceCategoryKey } from "./priceCategories";

const categories: Record<PcSlot, PriceCategoryKey> = {
  cpu: "cpu", gpu: "gpu", board: "motherboard", ram: "ram",
  storage: "ssd", psu: "psu", cooler: "cooler", case: "case",
};
const modelKey = (model: string) => model.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
const slots = Object.keys(PC_PARTS) as PcSlot[];

const offersByModel = new Map<string, PartOffer[]>();
function addOffer(slot: PcSlot, offer: PartOffer) {
  const key = `${slot}:${modelKey(offer.model)}`;
  const group = offersByModel.get(key);
  if (group) group.push(offer);
  else offersByModel.set(key, [offer]);
}

for (const slot of slots) {
  const category = categories[slot];
  const items = new Map(getLocalPrices(category).items.map(item => [item.id, item]));
  for (const product of CATALOG_PRODUCTS.filter(product => product.category === category)) {
    for (const listing of product.listings) {
      const item = items.get(listing.id);
      const origin = item?.goCode ? OUTBOUND_LINKS[item.goCode]?.originalUrl : undefined;
      if (!item || item.condition === "refurbished" || !item.checkedAt || !item.availabilityCheckedAt || !origin) continue;
      addOffer(slot, { model: product.name, quantity: 1, price: item.price, shipping: item.shippingFee ?? null,
        checkedAt: item.checkedAt, availabilityCheckedAt: item.availabilityCheckedAt, availability: item.availability,
        benefits: item, source: origin, goCode: item.goCode });
    }
  }
}
for (const review of reviews as FullPcReview[]) {
  for (const slot of slots) {
    const quotes = [review.costComparison?.parts[slot], review.componentPrices?.[slot]];
    for (const quote of quotes) {
      if (quote?.model === review.parts[slot]) {
        addOffer(slot, { ...quote, availability: "in-stock", availabilityCheckedAt: quote.checkedAt });
      }
    }
  }
}

/** Only explicit model and quantity matches, with today's delivery-inclusive observations. */
export function dailyPartsBasket(review: FullPcReview, now: number) {
  const parts: (NonNullable<ReturnType<typeof chooseDailyPartQuote>> & { slot: PcSlot })[] = [];
  const missing: PcSlot[] = [];
  for (const slot of slots) {
    const model = review.parts[slot];
    const quantity = review.quantities?.[slot] ?? 1;
    const offers = offersByModel.get(`${slot}:${modelKey(model)}`) ?? [];
    const best = chooseDailyPartQuote(offers, quantity, now);
    if (best) parts.push({ ...best, slot });
    else missing.push(slot);
  }
  const total = parts.reduce((sum, part) => sum + part.total, 0);
  return { parts, missing, total: !missing.length && Number.isSafeInteger(total) ? total : null };
}
