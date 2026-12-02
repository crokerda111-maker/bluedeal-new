import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { root, read, catalogProducts, getProductBuyingNotes, assessComponentQuality } from './detail-catalog.mjs';
import { detailCoverage, placeholder, reviewDisposition } from './detail-coverage.mjs';

const command = process.argv[2] ?? 'plan';
const arg = flag => { const index = process.argv.indexOf(flag); return index < 0 ? undefined : process.argv[index + 1]; };
const stateDir = path.resolve(arg('--state-dir') ?? path.join(root, '../outputs/bluedeal-detail-operations'));
const now = Date.now();
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const atomic = (file, value) => {
  const temporary = `${file}.${randomUUID()}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(temporary, file);
};
const readIfExists = (file, fallback) => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback;
if (!['plan', 'record-review'].includes(command)) throw new Error('Use plan or record-review --input <review.json>');
fs.mkdirSync(stateDir, { recursive: true });
const lock = path.join(stateDir, '.detail-queue.lock');
try { fs.mkdirSync(lock); } catch { throw new Error('DETAIL_QUEUE_BUSY: another run holds the lock; inspect a crashed process before removing its lock.'); }
try {
  const products = catalogProducts();
  const previous = readIfExists(path.join(stateDir, 'state.json'), { reviews: {} });
  const oldQueue = readIfExists(path.join(stateDir, 'queue.json'), { products: [] });
  const editorials = read('src/content/products/editorial.json').entries;
  const reviewed = read('src/content/products/growth-reviewed.json').products;
  const casePhotos = read('src/content/products/casePhotos.json');
  const caseOptions = read('src/content/products/caseOptions.json');
  const fullPcPhotos = read('src/content/products/fullPcPhotos.json');
  const boardMedia = read('src/content/products/motherboard-media.json');
  const pcReviews = read('src/content/fullPcReviews.json');
  const categories = read('src/content/priceSnapshot.schema.json').categories;
  const offers = categories.flatMap(category => read(`src/content/prices/${category}.json`).items);
  const allParts = new Set(pcReviews.flatMap(review => Object.values(review.parts ?? {})));
  const rows = products.map(product => {
    const editorial = editorials.find(entry => entry.catalogIds?.includes(product.id));
    const pc = pcReviews.find(review => review.productId === product.id);
    const casePhoto = pc && editorials.find(entry => entry.partNames?.includes(pc.parts?.case))?.photo;
    const context = {
      hasPhoto: Boolean(editorial?.photo || casePhotos[product.id] || caseOptions[product.id]?.length || fullPcPhotos[product.id] || casePhoto),
      hasPhotoLinks: Boolean(boardMedia[product.id]),
      hasBuyingNotes: Boolean(reviewed.some(entry => entry.id === product.id) || editorial || getProductBuyingNotes(product)),
      criteria: assessComponentQuality(product)?.criteria,
    };
    const gaps = detailCoverage(product, context);
    const productOffers = offers.filter(offer => product.listings.some(listing => listing.id === offer.id));
    const inStock = productOffers.some(offer => offer.availability === 'in-stock' && Number.isFinite(Date.parse(offer.availabilityCheckedAt)) && Date.parse(offer.availabilityCheckedAt) <= now && now - Date.parse(offer.availabilityCheckedAt) <= 86_400_000);
    const pcPart = allParts.has(product.name) || editorials.some(entry => entry.catalogIds?.includes(product.id) && entry.partNames?.some(name => allParts.has(name)));
    const core = gaps.filter(gap => !['image', 'review', 'measurement'].includes(gap.kind));
    // Price timestamps affect priority only, not a research hold's identity.
    const fingerprint = hash({ product, context, gaps });
    const row = { productId: product.id, name: product.name, category: product.category, kind: product.kind, fingerprint,
      priority: (core.length ? 100 : 0) + (inStock ? 40 : 0) + (pcPart ? 25 : 0) + (productOffers.length ? 15 : 0) + Math.min(core.length, 15),
      inStockObservedWithin24h: inStock, referencedInReviewedPc: pcPart, gaps,
      sources: product.sources, listings: product.listings,
      existingPhotoLinks: boardMedia[product.id] ?? null,
      hasPlaceholderSpecification: product.specifications.some(spec => placeholder.test(spec.value)),
    };
    return { ...row, ...(gaps.length ? reviewDisposition(row, previous.reviews[product.id], now) : { status: 'complete', nextReviewAt: null }) };
  });
  if (command === 'record-review') {
    if (!arg('--input')) throw new Error('Missing --input review JSON');
    const receipt = JSON.parse(fs.readFileSync(path.resolve(arg('--input')), 'utf8'));
    const row = rows.find(row => row.productId === receipt.productId);
    if (!row || row.fingerprint !== receipt.fingerprint) throw new Error('DETAIL_REVIEW_STALE_OR_WRONG_PRODUCT');
    const time = Date.parse(receipt.checkedAt);
    if (!Number.isFinite(time) || time > now || now - time > 86_400_000) throw new Error('DETAIL_REVIEW_TIME_INVALID');
    if (!['not-disclosed', 'exact-option-needed', 'access-blocked', 'review-not-found'].includes(receipt.outcome) || !receipt.reason?.trim()) throw new Error('DETAIL_REVIEW_REASON_REQUIRED');
    if (!Array.isArray(receipt.fields) || !receipt.fields.length || !receipt.fields.every(field => row.gaps.some(gap => gap.field === field))) throw new Error('DETAIL_REVIEW_FIELDS_REQUIRED');
    if (!Array.isArray(receipt.sources) || !receipt.sources.length || !receipt.sources.every(url => { try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password && !u.port; } catch { return false; } })) throw new Error('DETAIL_REVIEW_SOURCES_REQUIRED');
    const days = ['not-disclosed', 'review-not-found'].includes(receipt.outcome) ? 30 : 7;
    const saved = { ...receipt, nextReviewAt: new Date(time + days * 86_400_000).toISOString() };
    previous.reviews[row.productId] = [...(previous.reviews[row.productId] ?? []).filter(review => review.fingerprint === row.fingerprint && Date.parse(review.nextReviewAt) > now), saved];
    fs.mkdirSync(path.join(stateDir, 'reviews'), { recursive: true });
    atomic(path.join(stateDir, 'reviews', `${now}-${randomUUID()}.json`), saved);
    atomic(path.join(stateDir, 'state.json'), previous);
    Object.assign(row, reviewDisposition(row, previous.reviews[row.productId], now));
  }
  for (const row of rows) {
    const core = (row.pendingGaps ?? []).filter(gap => !['image', 'review', 'measurement'].includes(gap.kind));
    row.priority = (core.length ? 100 : 0) + (row.inStockObservedWithin24h ? 40 : 0) + (row.referencedInReviewedPc ? 25 : 0) + (row.listings.length ? 15 : 0) + Math.min(core.length, 15);
  }
  rows.sort((a, b) => b.priority - a.priority || a.productId.localeCompare(b.productId));
  const summary = { totalProducts: rows.length, productsWithGaps: rows.filter(row => row.gaps.length).length,
    placeholderSpecifications: rows.filter(row => row.hasPlaceholderSpecification).length,
    pending: rows.filter(row => row.status === 'pending').length, held: rows.filter(row => row.status === 'held').length,
    byKind: Object.fromEntries(['identity', 'seller-condition', 'specification', 'source', 'content', 'image', 'review', 'measurement'].map(kind => [kind, rows.filter(row => row.gaps.some(gap => gap.kind === kind)).length])),
  };
  const closedGaps = oldQueue.products.flatMap(old => {
    const current = rows.find(row => row.productId === old.productId);
    return current ? old.gaps.filter(gap => !current.gaps.some(next => next.field === gap.field)).map(gap => ({ productId: old.productId, field: gap.field })) : [];
  });
  const result = { generatedAt: new Date(now).toISOString(), timeZone: 'Asia/Seoul', catalogHash: hash(products), summary, closedGaps, products: rows };
  const next = rows.filter(row => row.status === 'pending').slice(0, 6);
  atomic(path.join(stateDir, 'queue.json'), result);
  atomic(path.join(stateDir, 'review-next.json'), { generatedAt: result.generatedAt, products: next });
  fs.mkdirSync(path.join(stateDir, 'runs'), { recursive: true });
  atomic(path.join(stateDir, 'runs', `${now}-${randomUUID()}.json`), { generatedAt: result.generatedAt, catalogHash: result.catalogHash, summary, closedGaps, nextProductIds: next.map(row => row.productId) });
  console.log(JSON.stringify({ ...summary, closedGaps: closedGaps.length, nextProductIds: next.map(row => row.productId) }, null, 2));
} finally { fs.rmdirSync(lock); }
