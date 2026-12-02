// Validate before modifying any public file. A stock check is not a new price.
export function applyObservation(item, row, originalUrl, productId, now = Date.now()) {
  const checked = Date.parse(row.checkedAt);
  const fail = reason => { throw new Error(`${reason}: ${row.offerId}`); };
  if (!item || item.id !== row.offerId || item.name !== row.name || originalUrl !== row.url || productId !== row.productId || !Number.isFinite(checked) || checked > now)
    fail('Invalid reviewed identity or observation time');
  if (row.adapter && (row.adapter !== 'seorin-single-option-v1' || !/^[a-f0-9]{64}$/.test(row.evidenceSha256 ?? '') || now - checked >= 86400000))
    fail('Expired or invalid automatic observation evidence');
  if (row.previousPrice !== undefined && (item.price !== row.previousPrice || item.checkedAt !== row.previousCheckedAt))
    fail('Public price changed after collection');
  const previousTime = row.state === 'sold-out' ? item.availabilityCheckedAt : item.checkedAt;
  if (Date.parse(previousTime ?? '') > checked) fail('Refusing to replace newer observation');
  if (row.state === 'sold-out') {
    if (row.availability !== 'out-of-stock' || 'price' in row || !row.reason) fail('Invalid unavailable observation');
    return {...item, availability: 'out-of-stock', availabilityCheckedAt: row.checkedAt};
  }
  if (row.state !== 'confirmed' || !row.quantityOneVerified || !Number.isSafeInteger(row.price) || row.price <= 0 || row.quantityOneTotal !== row.price || row.ordinaryDeliveredKRW !== row.price + row.shippingFee || row.availability !== 'in-stock' || !Number.isSafeInteger(row.shippingFee) || row.shippingFee < 0 || typeof row.shippingNote !== 'string' || typeof row.priceNote !== 'string')
    fail('Invalid reviewed price or shipping');
  const next = {...item};
  for (const key of Object.keys(next)) if (/^(instant|coupon|card)/.test(key)) delete next[key];
  return {...next, price: row.price, shippingFee: row.shippingFee, shippingNote: row.shippingNote, priceNote: row.priceNote,
    checkedAt: row.checkedAt, updatedAt: row.checkedAt, availability: row.availability, availabilityCheckedAt: row.checkedAt};
}
