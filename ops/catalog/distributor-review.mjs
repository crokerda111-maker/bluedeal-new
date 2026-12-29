const fields = new Set(['features', 'specifications', 'facts', 'sources', 'notes', 'strengths']);
const categories = new Set(['cpu','motherboard','ram','gpu','ssd','hdd','psu','case','cooler','fullpc','halfpc','bundle']);
function evidence(source, now) {
  const url = new URL(source.url); const observed = Date.parse(source.observedAt);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || /(?:token|password|secret|affiliate|affid)=/i.test(url.search) || !source.label?.trim() || !Number.isFinite(observed) || observed > now) throw new Error('INVALID_DISTRIBUTOR_EVIDENCE');
}
function content(row, now) {
  for (const field of fields) if (row[field] !== undefined && !Array.isArray(row[field])) throw new Error('INVALID_DISTRIBUTOR_FIELD');
  if (!row.sources?.length) throw new Error('MISSING_DISTRIBUTOR_EVIDENCE');
  for (const source of row.sources) evidence(source, now);
  for (const fact of row.facts ?? []) {
    if (!fact.key || typeof fact.value !== 'string' || !fact.value.trim()) throw new Error('INVALID_DISTRIBUTOR_FACT');
    evidence(fact.source, now);
  }
  for (const strength of row.strengths ?? []) {
    if (!strength.sources?.length) throw new Error('MISSING_DISTRIBUTOR_EVIDENCE');
    for (const source of strength.sources) evidence(source, now);
  }
}

/** Apply reviewed identities; preserved merchant prices and links are never writable here. */
export function applyDistributorReview(products, review, now=Date.now()) {
  if (review.schemaVersion !== 1) throw new Error('INVALID_DISTRIBUTOR_REVIEW_VERSION');
  const result = structuredClone(products); const ids = new Set(result.map(p=>p.id)); const patched = new Set();
  for (const patch of review.enrichments) {
    const product = result.find(p=>p.id===patch.id);
    if (!product || patched.has(patch.id)) throw new Error('INVALID_DISTRIBUTOR_MATCH');
    patched.add(patch.id); content(patch,now);
    for (const [key,value] of Object.entries(patch)) {
      if (key==='id') continue;
      if (!fields.has(key) || !Array.isArray(value)) throw new Error('UNSAFE_DISTRIBUTOR_PATCH');
      product[key]=[...new Map([...(product[key]??[]),...value].map(item=>[typeof item==='string'?item:JSON.stringify(item),item])).values()];
    }
  }
  const allowed = new Set(['id','name','category','brand','subtype','kind','description','lifecycle','domesticState','manufacturerPartNumber','listObservedAt','issues','reviewSummary','reviewSources','listings',...fields]);
  for (const product of review.additions) {
    if (!/^distributor-[a-z]+-\d+$/.test(product.id) || ids.has(product.id) || !categories.has(product.category) || product.kind!=='model' || product.lifecycle!=='unknown' || product.domesticState!=='unverified' || product.manufacturerPartNumber!==null || product.listings.length || product.reviewSummary!==null || product.reviewSources.length || product.issues.length || Object.keys(product).some(key=>!allowed.has(key))) throw new Error('INVALID_DISTRIBUTOR_ADDITION');
    content(product,now);ids.add(product.id);result.push(structuredClone(product));
  }
  return result;
}

function observedAt(stamp) {
  return typeof stamp === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)
    ? Date.parse(stamp) : NaN;
}

/** Review timestamps attest to the original option. New price checks must be
 * independently present in the observation log before they can be linked. */
export function linkReviewedDistributorOffers(products, review, pricePayloads, history, outbound, now = Date.now()) {
  const fail = () => { throw new Error('INVALID_DISTRIBUTOR_OFFER_LINK'); };
  if (review.schemaVersion !== 1 || history.schemaVersion !== 1 || !Number.isFinite(now)) fail();
  const confirmed = review.decisions.filter(row => row.priceState === 'confirmed');
  const decisions = new Map(confirmed.map(row => [row.listingId, row]));
  if (decisions.size !== confirmed.length || decisions.size !== review.links.length) fail();
  const models = new Map([...review.additions, ...review.enrichments].map(row => [row.id, row]));
  const offers = new Map();
  for (const { category, items } of pricePayloads) {
    for (const item of items) {
      if (!decisions.has(item.id)) continue;
      if (offers.has(item.id)) fail();
      offers.set(item.id, { ...item, category });
    }
  }
  const observations = new Map();
  for (const row of history.observations) {
    if (!decisions.has(row.offerId)) continue;
    if (!observations.has(row.offerId)) observations.set(row.offerId, []);
    observations.get(row.offerId).push(row);
  }
  const links = review.links.map(link => {
    const decision = decisions.get(link.listingId);
    const offer = offers.get(link.listingId);
    const rows = observations.get(link.listingId);
    if (!decision || !offer || !rows || decision.productId !== link.productId ||
        decision.category !== offer.category || !/^\d+$/.test(decision.sourceId) ||
        typeof decision.checkedAt !== 'string' || decision.checkedAt.replace(/\+00:00$/, 'Z') !== link.checkedAt) fail();
    const url = 'https://www.seorinexpress.com/goods/goods_view.php?goodsNo=' + decision.sourceId;
    const endpoint = outbound[offer.goCode];
    const model = models.get(link.productId);
    if (endpoint?.code !== offer.goCode || endpoint?.merchant !== 'seorinexpress' || endpoint.originalUrl !== url ||
        !model?.sources.some(source => source.kind === 'retailer-listing' && source.url === url &&
          source.observedAt === decision.checkedAt && source.label === '서린 공식몰 · ' + offer.name)) fail();

    const original = observedAt(link.checkedAt);
    const current = observedAt(offer.checkedAt);
    if (!Number.isFinite(original) || !Number.isFinite(current) || current > now ||
        (offer.checkedAt !== link.checkedAt && current <= original)) fail();
    const matches = (stamp, quote) => {
      const found = rows.filter(row => row.checkedAt === stamp);
      return found.length === 1 && Number.isSafeInteger(quote.price) && quote.price > 0 &&
        Number.isSafeInteger(quote.shippingFee) && quote.shippingFee >= 0 &&
        found[0].price === quote.price && found[0].shippingFee === quote.shippingFee;
    };
    if (!matches(link.checkedAt, decision) || !matches(offer.checkedAt, offer) ||
        rows.some(row => !(observedAt(row.checkedAt) <= current))) fail();
    return { ...link, checkedAt: offer.checkedAt };
  });
  return linkDistributorOffers(products, links, pricePayloads);
}

/** A separate evidence gate links already-validated merchant observations, never prices in model rows. */
export function linkDistributorOffers(products, links, pricePayloads) {
  const result=structuredClone(products);
  const byId=new Map(result.map(p=>[p.id,p]));
  const prices=new Map(pricePayloads.flatMap(payload=>payload.items.map(item=>[item.id,{...item,category:payload.category}])));
  const owners=new Map();
  for (const product of result) {
    for (const listing of product.listings) {
      if (owners.has(listing.id)) throw new Error('INVALID_DISTRIBUTOR_OFFER_LINK');
      owners.set(listing.id, product.id);
    }
  }
  const seen=new Set();
  for(const link of links){
    const product=byId.get(link.productId),offer=prices.get(link.listingId);
    if(!product||!offer||offer.category!==product.category||offer.source!=='서린 공식몰'||offer.seller!=='서린씨앤아이'||offer.checkedAt!==link.checkedAt||!offer.goCode||seen.has(link.listingId)||(owners.has(link.listingId)&&owners.get(link.listingId)!==product.id))throw new Error('INVALID_DISTRIBUTOR_OFFER_LINK');
    seen.add(link.listingId);owners.set(link.listingId,product.id);
    if(!product.listings.some(listing=>listing.id===offer.id))product.listings.push({id:offer.id,merchant:offer.source,seller:offer.seller,pricePage:`/prices/${product.category}#${offer.id}`});
    product.domesticState='listing-observed';
    if(product.kind==='model')product.kind='retailer-reviewed-model';
  }
  return result;
}
